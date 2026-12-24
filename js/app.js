import {
  BET_OPTIONS,
  STARTING_BALANCE,
  SYMBOLS,
  applySpin,
  canSpin,
  createGame,
  isBroke,
  resetGame,
  setBet,
  spinReels,
  symbolById,
} from "./slot-engine.js";

const VISIBLE_ROWS = 3;
const STRIP_COPIES = 18;

const state = {
  game: createGame(),
  spinning: false,
  forcedSymbols: null,
};

const els = {
  reels: [...document.querySelectorAll(".reel")],
  strips: [...document.querySelectorAll(".reel-strip")],
  balance: document.getElementById("balanceValue"),
  bet: document.getElementById("betValue"),
  win: document.getElementById("winValue"),
  jackpot: document.getElementById("jackpotValue"),
  status: document.getElementById("status"),
  spinBtn: document.getElementById("spinBtn"),
  resetBtn: document.getElementById("resetBtn"),
  betOptions: document.getElementById("betOptions"),
  paytableList: document.getElementById("paytableList"),
  winOverlay: document.getElementById("winOverlay"),
  winKicker: document.getElementById("winKicker"),
  winTitle: document.getElementById("winTitle"),
  winAmount: document.getElementById("winAmount"),
  winCloseBtn: document.getElementById("winCloseBtn"),
  brokeOverlay: document.getElementById("brokeOverlay"),
  brokeResetBtn: document.getElementById("brokeResetBtn"),
  sparkles: document.getElementById("sparkles"),
  canvas: document.getElementById("coinCanvas"),
};

const audio = createAudio();

function symbolHeight() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--symbol-h");
  return Number.parseFloat(raw) || 80;
}

function createAudio() {
  let ctx;
  const ensure = () => {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  };
  const tone = (freq, duration, type = "triangle", gainValue = 0.05) => {
    try {
      const context = ensure();
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = gainValue;
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
      osc.stop(context.currentTime + duration);
    } catch {
      // Audio is optional.
    }
  };
  return {
    spin() {
      tone(180, 0.12, "sawtooth", 0.03);
    },
    stop() {
      tone(320, 0.08, "square", 0.03);
    },
    win() {
      tone(523, 0.12, "triangle", 0.06);
      setTimeout(() => tone(659, 0.12, "triangle", 0.06), 90);
      setTimeout(() => tone(784, 0.2, "triangle", 0.07), 180);
    },
    lose() {
      tone(196, 0.16, "sine", 0.04);
    },
  };
}

function fillStrip(strip, finalIds, { restAtEnd = true } = {}) {
  const height = symbolHeight();
  const sequence = [];
  for (let i = 0; i < STRIP_COPIES; i += 1) {
    for (const symbol of SYMBOLS) sequence.push(symbol.id);
  }
  sequence.push(...finalIds);
  strip.innerHTML = sequence
    .map((id) => {
      const symbol = symbolById(id);
      const glyph = id === "bar" ? "" : symbol.glyph;
      return `<div class="symbol" data-id="${id}">${glyph}</div>`;
    })
    .join("");
  const offset = restAtEnd ? (sequence.length - VISIBLE_ROWS) * height : 0;
  strip.style.transition = "none";
  strip.style.transform = `translateY(-${offset}px)`;
  return sequence.length;
}

function visibleWindow(centerId) {
  const ids = SYMBOLS.map((symbol) => symbol.id);
  const index = Math.max(0, ids.indexOf(centerId));
  const top = ids[(index + ids.length - 1) % ids.length];
  const bottom = ids[(index + 1) % ids.length];
  return [top, centerId, bottom];
}

function renderBets() {
  els.betOptions.innerHTML = BET_OPTIONS.map(
    (bet) =>
      `<button class="bet-btn${bet === state.game.bet ? " active" : ""}" type="button" data-bet="${bet}" ${
        state.spinning || state.game.balance < bet ? "disabled" : ""
      }>${bet}</button>`
  ).join("");
}

function renderPaytable() {
  const rows = [
    ["幸运7 × 3", "50 倍"],
    ["钻石 × 3", "25 倍"],
    ["星星 × 3", "15 倍"],
    ["铃铛 × 3", "10 倍"],
    ["BAR × 3", "8 倍"],
    ["柠檬 × 3", "5 倍"],
    ["樱桃 × 3", "4 倍"],
    ["任意双樱桃", "2 倍"],
  ];
  els.paytableList.innerHTML = rows
    .map(([name, odds]) => `<li><span>${name}</span><strong>${odds}</strong></li>`)
    .join("");
}

function renderMeters() {
  const shownBalance = state.spinning ? state.game.balance - state.game.bet : state.game.balance;
  els.balance.textContent = String(shownBalance);
  els.bet.textContent = String(state.game.bet);
  els.win.textContent = String(state.game.lastWin);
  els.jackpot.textContent = String(50 * state.game.bet);
  els.spinBtn.disabled = state.spinning || !canSpin(state.game);
  els.resetBtn.disabled = state.spinning;
}

function renderStatus(message) {
  els.status.textContent = message;
}

function renderAll() {
  renderBets();
  renderMeters();
}

function showOverlay(el, visible) {
  el.classList.toggle("hidden", !visible);
}

function spawnSparkles() {
  els.sparkles.innerHTML = "";
  for (let i = 0; i < 28; i += 1) {
    const spark = document.createElement("span");
    spark.className = "spark";
    spark.style.left = `${Math.random() * 100}%`;
    spark.style.top = `${Math.random() * 100}%`;
    spark.style.animationDelay = `${Math.random() * 2}s`;
    els.sparkles.appendChild(spark);
  }
}

function celebrateCoins() {
  const canvas = els.canvas;
  const ctx = canvas.getContext("2d");
  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  const coins = Array.from({ length: 42 }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * 180,
    r: 8 + Math.random() * 8,
    v: 3 + Math.random() * 4,
    drift: -1 + Math.random() * 2,
  }));
  let frames = 0;
  const tick = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    coins.forEach((coin) => {
      coin.y += coin.v;
      coin.x += coin.drift;
      ctx.beginPath();
      ctx.fillStyle = "#f6d37a";
      ctx.arc(coin.x, coin.y, coin.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff4c4";
      ctx.fillRect(coin.x - 2, coin.y - coin.r + 3, 4, coin.r);
    });
    frames += 1;
    if (frames < 90) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  tick();
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function animateReel(reel, strip, finalCenter, delay) {
  const height = symbolHeight();
  const windowIds = visibleWindow(finalCenter);
  const length = fillStrip(strip, windowIds, { restAtEnd: false });
  reel.classList.add("spinning");
  await wait(delay);
  strip.style.transition = `transform ${900 + delay}ms cubic-bezier(0.12, 0.7, 0.18, 1)`;
  strip.style.transform = `translateY(-${(length - VISIBLE_ROWS) * height}px)`;
  await wait(900 + delay);
  reel.classList.remove("spinning");
  audio.stop();
}

async function playSpin() {
  if (state.spinning || !canSpin(state.game)) return;
  state.spinning = true;
  state.game = { ...state.game, lastWin: 0, lastResult: null };
  renderAll();
  renderStatus("转轴旋转中…");
  showOverlay(els.winOverlay, false);
  els.reels.forEach((reel) => reel.classList.remove("winner"));
  document.body.classList.remove("celebrate");
  audio.spin();

  const symbols = state.forcedSymbols ?? spinReels();
  state.forcedSymbols = null;

  await Promise.all(
    els.reels.map((reel, index) =>
      animateReel(reel, els.strips[index], symbols[index], index * 280)
    )
  );

  state.game = applySpin(state.game, symbols);
  state.spinning = false;
  renderAll();

  if (state.game.lastResult === "win") {
    els.reels.forEach((reel) => reel.classList.add("winner"));
    document.body.classList.add("celebrate");
    audio.win();
    celebrateCoins();
    renderStatus(`${state.game.lastLabel}！赢得 ${state.game.lastWin} 金币`);
    els.winKicker.textContent = state.game.lastKind === "jackpot" ? "头奖时刻" : "恭喜中奖";
    els.winTitle.textContent = state.game.lastLabel;
    els.winAmount.textContent = `+${state.game.lastWin} 金币`;
    showOverlay(els.winOverlay, true);
  } else {
    audio.lose();
    renderStatus("未中奖，再试一次吧");
  }

  if (isBroke(state.game)) {
    showOverlay(els.brokeOverlay, true);
    renderStatus("金币不足，请重新开始");
  }
}

function reset() {
  if (state.spinning) return;
  state.game = resetGame();
  state.forcedSymbols = null;
  showOverlay(els.winOverlay, false);
  showOverlay(els.brokeOverlay, false);
  document.body.classList.remove("celebrate");
  els.reels.forEach((reel, index) => {
    reel.classList.remove("winner");
    fillStrip(els.strips[index], visibleWindow(state.game.lastSymbols[index]));
  });
  renderAll();
  renderStatus("选择下注后，点击「开始旋转」");
}

function setup() {
  spawnSparkles();
  renderPaytable();
  reset();

  els.betOptions.addEventListener("click", (event) => {
    const button = event.target.closest("[data-bet]");
    if (!button) return;
    state.game = setBet(state.game, Number(button.dataset.bet));
    renderAll();
    renderStatus(`已选择下注 ${state.game.bet} 金币`);
  });

  els.spinBtn.addEventListener("click", () => {
    playSpin();
  });
  els.resetBtn.addEventListener("click", reset);
  els.brokeResetBtn.addEventListener("click", reset);
  els.winCloseBtn.addEventListener("click", () => showOverlay(els.winOverlay, false));

  window.addEventListener("resize", () => {
    if (state.spinning) return;
    els.reels.forEach((reel, index) => {
      fillStrip(els.strips[index], visibleWindow(state.game.lastSymbols[index]));
    });
  });

  window.slotGame = {
    getState: () => ({ ...state.game, spinning: state.spinning }),
    forceNext: (symbols) => {
      state.forcedSymbols = symbols;
    },
    setBalance: (balance) => {
      state.game = { ...state.game, balance };
      renderAll();
      if (isBroke(state.game)) showOverlay(els.brokeOverlay, true);
    },
    spin: playSpin,
    reset,
    startingBalance: STARTING_BALANCE,
  };
}

setup();
