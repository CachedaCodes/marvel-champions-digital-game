import { describe, expect, it } from "vitest";
import {
  dzLabelOf,
  dzRewardLabelOf,
  endeavorDifficultyLabelOf,
  influenceTierLabelOf,
  lootRowLabelOf,
  modularTierLabelOf,
  realityLabelOf,
} from "./endeavor-map-model.js";

describe("the map's words", () => {
  it("names each printed difficulty", () => {
    expect(endeavorDifficultyLabelOf("standard")).toBe("Standard");
    expect(endeavorDifficultyLabelOf("standard-ii")).toBe("Standard II");
    expect(endeavorDifficultyLabelOf("expert")).toBe("Expert");
    expect(endeavorDifficultyLabelOf("expert-ii")).toBe("Expert II");
    expect(endeavorDifficultyLabelOf("heroic-i")).toBe("Heroic I");
    expect(endeavorDifficultyLabelOf("heroic-ii")).toBe("Heroic II");
    expect(endeavorDifficultyLabelOf("heroic-iii")).toBe("Heroic III");
  });

  it("names the four Hero-Tier bands", () => {
    expect(influenceTierLabelOf("C")).toBe("Tier-C heroes");
    expect(influenceTierLabelOf("S")).toBe("Tier-S heroes");
  });

  it("prints a DZ and its reward the way the chart does", () => {
    expect(dzLabelOf(2)).toBe("DZ-2");
    expect(lootRowLabelOf(["L-2", "L-1", "L-1"])).toBe("L-2 · L-1 · L-1");
    expect(dzRewardLabelOf({ xp: 200, loot: ["L-2", "L-1", "L-1"] })).toBe("200 XP · L-2 · L-1 · L-1");
  });

  it("names a Reality and a modular set's tier", () => {
    expect(realityLabelOf({ name: "Reality 01", earth: "Earth-616" })).toBe("Reality 01 · Earth-616");
    expect(modularTierLabelOf("M-2")).toBe("Tier M-2");
    expect(modularTierLabelOf(null)).toBe("No Endeavor reward");
  });
});
