import { describe, expect, it } from "vitest";
import { LOSS_ROWS, lossRowOf } from "./lossRewards.js";
import { DROP_ZONES } from "./realities.js";

describe("the loss rows", () => {
  it("pays the printed row by difficulty", () => {
    expect(lossRowOf("standard")).toEqual({ xp: 150, loot: "L-2" });
    expect(lossRowOf("standard-ii")).toEqual({ xp: 200, loot: "L-3" });
    expect(lossRowOf("expert")).toEqual({ xp: 250, loot: "L-4" });
    expect(lossRowOf("expert-ii")).toEqual({ xp: 300, loot: "L-5" });
  });

  it("pays Expert II's row for every Heroic level", () => {
    expect(lossRowOf("heroic-i")).toEqual(LOSS_ROWS["expert-ii"]);
    expect(lossRowOf("heroic-ii")).toEqual(LOSS_ROWS["expert-ii"]);
    expect(lossRowOf("heroic-iii")).toEqual(LOSS_ROWS["expert-ii"]);
  });

  it("covers every difficulty a printed Drop Zone can name", () => {
    for (const row of DROP_ZONES) expect(lossRowOf(row.difficulty)).toBeDefined();
  });
});
