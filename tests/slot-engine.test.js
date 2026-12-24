import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  STARTING_BALANCE,
  BET_OPTIONS,
  SYMBOLS,
  createGame,
  setBet,
  canSpin,
  applySpin,
  evaluateSpin,
  resetGame,
} from "../js/slot-engine.js";

describe("slot engine", () => {
  it("starts with coins and the lowest bet", () => {
    const game = createGame();
    assert.equal(game.balance, STARTING_BALANCE);
    assert.equal(game.bet, BET_OPTIONS[0]);
    assert.equal(game.lastWin, 0);
    assert.equal(game.spinning, false);
  });

  it("changes bet only to allowed amounts the player can afford", () => {
    const game = createGame();
    const next = setBet(game, 50);
    assert.equal(next.bet, 50);
    assert.equal(setBet(game, 7).bet, game.bet);
    const broke = { ...game, balance: 20 };
    assert.equal(setBet(broke, 50).bet, broke.bet);
  });

  it("pays for three matching symbols using the paytable", () => {
    assert.equal(evaluateSpin(["seven", "seven", "seven"], 10).payout, 500);
    assert.equal(evaluateSpin(["diamond", "diamond", "diamond"], 10).payout, 250);
    assert.equal(evaluateSpin(["star", "star", "star"], 20).payout, 300);
    assert.equal(evaluateSpin(["bell", "bell", "bell"], 10).payout, 100);
    assert.equal(evaluateSpin(["bar", "bar", "bar"], 10).payout, 80);
    assert.equal(evaluateSpin(["lemon", "lemon", "lemon"], 10).payout, 50);
    assert.equal(evaluateSpin(["cherry", "cherry", "cherry"], 10).payout, 40);
  });

  it("pays a small prize for two cherries and nothing for a miss", () => {
    assert.equal(evaluateSpin(["cherry", "lemon", "cherry"], 10).payout, 20);
    assert.equal(evaluateSpin(["cherry", "cherry", "star"], 10).payout, 20);
    assert.equal(evaluateSpin(["lemon", "star", "bell"], 10).payout, 0);
    assert.equal(evaluateSpin(["seven", "seven", "bar"], 10).payout, 0);
  });

  it("deducts the bet, then adds any winnings", () => {
    const game = createGame();
    const afterLoss = applySpin(game, ["lemon", "star", "bell"]);
    assert.equal(afterLoss.balance, STARTING_BALANCE - game.bet);
    assert.equal(afterLoss.lastWin, 0);
    assert.equal(afterLoss.lastResult, "lose");

    const afterWin = applySpin(game, ["seven", "seven", "seven"]);
    assert.equal(afterWin.balance, STARTING_BALANCE - game.bet + 50 * game.bet);
    assert.equal(afterWin.lastWin, 50 * game.bet);
    assert.equal(afterWin.lastResult, "win");
  });

  it("blocks spinning when the balance cannot cover the bet", () => {
    const game = { ...createGame(), balance: 5, bet: 10 };
    assert.equal(canSpin(game), false);
    assert.throws(() => applySpin(game, ["cherry", "cherry", "cherry"]));
  });

  it("resets coins and bet when the player is broke", () => {
    const broke = { ...createGame(), balance: 0, bet: 100, lastWin: 40 };
    const reset = resetGame(broke);
    assert.equal(reset.balance, STARTING_BALANCE);
    assert.equal(reset.bet, BET_OPTIONS[0]);
    assert.equal(reset.lastWin, 0);
  });

  it("exposes a complete symbol set for the reels", () => {
    assert.deepEqual(
      SYMBOLS.map((s) => s.id),
      ["cherry", "lemon", "bar", "bell", "star", "diamond", "seven"]
    );
  });
});
