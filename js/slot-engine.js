export const STARTING_BALANCE = 1000;
export const BET_OPTIONS = [10, 20, 50, 100];

export const SYMBOLS = [
  { id: "cherry", label: "樱桃", glyph: "🍒", weight: 28 },
  { id: "lemon", label: "柠檬", glyph: "🍋", weight: 22 },
  { id: "bar", label: "BAR", glyph: "BAR", weight: 16 },
  { id: "bell", label: "铃铛", glyph: "🔔", weight: 14 },
  { id: "star", label: "星星", glyph: "⭐", weight: 10 },
  { id: "diamond", label: "钻石", glyph: "💎", weight: 7 },
  { id: "seven", label: "幸运7", glyph: "7", weight: 3 },
];

const TRIPLE_MULTIPLIERS = {
  seven: 50,
  diamond: 25,
  star: 15,
  bell: 10,
  bar: 8,
  lemon: 5,
  cherry: 4,
};

export function createGame() {
  return {
    balance: STARTING_BALANCE,
    bet: BET_OPTIONS[0],
    lastWin: 0,
    lastResult: null,
    lastSymbols: ["cherry", "star", "diamond"],
    spinning: false,
  };
}

export function canSpin(game) {
  return !game.spinning && game.balance >= game.bet;
}

export function setBet(game, bet) {
  if (!BET_OPTIONS.includes(bet) || game.balance < bet || game.spinning) {
    return game;
  }
  return { ...game, bet };
}

export function evaluateSpin(symbols, bet) {
  const [a, b, c] = symbols;
  if (a === b && b === c) {
    const multiplier = TRIPLE_MULTIPLIERS[a] ?? 0;
    return {
      payout: multiplier * bet,
      kind: multiplier >= 25 ? "jackpot" : "triple",
      label: multiplier >= 25 ? "大奖" : "三连",
    };
  }

  const cherries = symbols.filter((id) => id === "cherry").length;
  if (cherries >= 2) {
    return { payout: 2 * bet, kind: "pair", label: "双樱桃" };
  }

  return { payout: 0, kind: "miss", label: "未中奖" };
}

export function applySpin(game, symbols) {
  if (!canSpin(game)) {
    throw new Error("余额不足，无法开始");
  }
  const result = evaluateSpin(symbols, game.bet);
  const balance = game.balance - game.bet + result.payout;
  return {
    ...game,
    balance,
    lastWin: result.payout,
    lastResult: result.payout > 0 ? "win" : "lose",
    lastSymbols: [...symbols],
    lastKind: result.kind,
    lastLabel: result.label,
    spinning: false,
  };
}

export function resetGame() {
  return createGame();
}

export function pickSymbol(random = Math.random) {
  const total = SYMBOLS.reduce((sum, symbol) => sum + symbol.weight, 0);
  let ticket = random() * total;
  for (const symbol of SYMBOLS) {
    ticket -= symbol.weight;
    if (ticket <= 0) return symbol.id;
  }
  return SYMBOLS[SYMBOLS.length - 1].id;
}

export function spinReels(random = Math.random) {
  return [pickSymbol(random), pickSymbol(random), pickSymbol(random)];
}

export function symbolById(id) {
  return SYMBOLS.find((symbol) => symbol.id === id);
}

export function isBroke(game) {
  return game.balance < BET_OPTIONS[0];
}
