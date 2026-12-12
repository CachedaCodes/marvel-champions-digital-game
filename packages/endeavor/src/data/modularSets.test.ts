import { describe, expect, it } from "vitest";
import {
  MODULAR_SET_TIERS,
  MODULAR_TIER_REWARDS,
  modularRewardFor,
  modularRewardOf,
  modularTierOf,
  rewardModularSetsOf,
} from "./modularSets.js";

describe("the modular-set checklist", () => {
  it("prints five tiers with one reward row each", () => {
    expect(MODULAR_TIER_REWARDS.map((row) => row.tier)).toEqual(["M-1", "M-2", "M-3", "M-4", "M-5"]);
    expect(MODULAR_TIER_REWARDS.map((row) => `${row.xp}/${row.loot}`)).toEqual([
      "25/L-1",
      "50/L-2",
      "75/L-2",
      "100/L-3",
      "125/L-4",
    ]);
  });

  it("files each checklist set under exactly one tier, with the checklist's own counts", () => {
    expect(MODULAR_SET_TIERS.size).toBe(47);
    const counts = { "M-1": 0, "M-2": 0, "M-3": 0, "M-4": 0, "M-5": 0 };
    for (const tier of MODULAR_SET_TIERS.values()) counts[tier] += 1;
    expect(counts).toEqual({ "M-1": 7, "M-2": 8, "M-3": 11, "M-4": 11, "M-5": 10 });
    expect(modularTierOf("bomb_scare")).toBe("M-1");
    expect(modularTierOf("exper_weapon")).toBe("M-2");
    expect(modularTierOf("mot")).toBe("M-3");
    expect(modularTierOf("black_order")).toBe("M-4");
    expect(modularTierOf("wrecking_crew_modular")).toBe("M-5");
    expect(modularTierOf("standard_ii")).toBeNull();
  });

  it("counts only the two highest tiers when an encounter brings more than two", () => {
    // Crossbones' printed sets: Hydra Assault (M-2), Weapon Master (M-2) and Legions of Hydra (M-5).
    expect(rewardModularSetsOf(["hydra_assault", "weap_master", "legions_of_hydra"])).toEqual([
      "legions_of_hydra",
      "hydra_assault",
    ]);
    // Two sets are both counted, whatever their order.
    expect([...rewardModularSetsOf(["bomb_scare", "legions_of_hydra"])].sort()).toEqual([
      "bomb_scare",
      "legions_of_hydra",
    ]);
    expect(rewardModularSetsOf(["bomb_scare"])).toEqual(["bomb_scare"]);
    expect(rewardModularSetsOf([])).toEqual([]);
  });

  it("ranks a set outside the checklist below every printed tier", () => {
    expect(rewardModularSetsOf(["bomb_scare", "not_printed"])).toEqual(["bomb_scare", "not_printed"]);
    expect(rewardModularSetsOf(["not_printed", "not_printed_either"])).toEqual(["not_printed", "not_printed_either"]);
  });

  it("sums the reward rows of exactly the sets given, which are the chosen paying sets", () => {
    expect(modularRewardOf("M-4")).toEqual({ tier: "M-4", xp: 100, loot: "L-3" });
    expect(modularRewardFor(["legions_of_hydra", "weap_master"])).toEqual({
      xp: 125 + 50,
      loot: ["L-4", "L-2"],
      counted: ["legions_of_hydra", "weap_master"],
    });
    // No re-ranking: three sets given are three sets paid, so callers pass the launch's chosen reward list.
    expect(modularRewardFor(["bomb_scare", "legions_of_hydra", "weap_master"])).toEqual({
      xp: 25 + 125 + 50,
      loot: ["L-1", "L-4", "L-2"],
      counted: ["bomb_scare", "legions_of_hydra", "weap_master"],
    });
    expect(modularRewardFor(["not_printed"])).toEqual({ xp: 0, loot: [], counted: [] });
    expect(modularRewardFor([])).toEqual({ xp: 0, loot: [], counted: [] });
  });
});
