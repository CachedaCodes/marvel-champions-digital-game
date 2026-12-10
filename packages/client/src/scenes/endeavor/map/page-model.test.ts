import { describe, expect, it } from "vitest";
import { suitUp, tierCHeroesOf } from "@mc/endeavor";
import { campaignFrameOf } from "../../../view/campaign-frame.js";
import { defaultRewardSetIdsOf, mapPageModelOf, mapStateFor, modularSetIdsOf } from "./page-model.js";

const ROSTER = tierCHeroesOf();
const NOW = "2026-12-09T10:00:00.000Z";

function aRun() {
  const result = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed: 4242,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!result.ok) throw new Error(result.problems.join(" "));
  return result.run;
}

function openState(reality = 1, dz = 1) {
  const state = mapStateFor();
  state.run = aRun();
  state.loading = false;
  state.openDz = { reality, dz };
  state.encounterId = "rhino";
  state.rewardSetIds = defaultRewardSetIdsOf("rhino");
  return state;
}

const frame = campaignFrameOf({ width: 1440, height: 900 });

describe("the Reality map", () => {
  it("draws all six Realities and ten Drop Zones, with only Reality 01 DZ-1..3 playable", () => {
    const state = mapStateFor();
    state.run = aRun();
    state.loading = false;
    const model = mapPageModelOf({ frame, state, glyph: null });
    expect(model.realities).toHaveLength(6);
    for (const reality of model.realities) expect(reality.cells).toHaveLength(10);
    expect(model.realities[0]!.label).toBe("Reality 01 · Earth-616");
    expect(model.realities[0]!.cells.map((cell) => cell.playable)).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(model.realities[0]!.cells[0]).toMatchObject({
      reality: 1,
      dz: 1,
      label: "DZ-1",
      difficulty: "Standard",
      difficultyKind: "standard",
      xp: "200 XP",
      reward: "200 XP · L-2 · L-1 · L-1",
      selected: false,
    });
    expect(model.realities[0]!.cells[3]!.lockedLabel).toBe("Locked");
    expect(model.tiers.map((tier) => `${tier.tier}:${tier.span}`)).toEqual(["C:3", "B:2", "A:3", "S:2"]);
    // The columns each band holds, for the phone's own tab.
    expect(model.tiers.map((tier) => tier.dzs.join(","))).toEqual(["1,2,3", "4,5", "6,7,8", "9,10"]);
  });

  it("opens a DZ with its first encounter and its printed modular sets", () => {
    const model = mapPageModelOf({ frame, state: openState(), glyph: null });
    const dialog = model.dialog!;
    expect(dialog.heading).toBe("Reality 01 · DZ-1");
    expect(dialog.difficulty).toBe("Standard");
    expect(dialog.encounters.map((option) => option.name)).toEqual(["Risky Business", "Rhino", "Breakout"]);
    expect(dialog.encounters.find((option) => option.selected)?.id).toBe("rhino");
    expect(dialog.modulars).toEqual([
      {
        id: "bomb_scare",
        name: "Bomb Scare",
        tier: "M-1",
        tierLabel: "Tier M-1",
        rewardSet: true,
        locked: true,
      },
    ]);
    expect(dialog.launch.enabled).toBe(true);
  });

  it("models the no-modular encounter", () => {
    const state = openState(1, 1);
    state.encounterId = "breakout";
    state.rewardSetIds = defaultRewardSetIdsOf("breakout");
    const dialog = mapPageModelOf({ frame, state, glyph: null }).dialog!;
    expect(dialog.modulars).toEqual([]);
    expect(dialog.modularHint).toBe("This encounter takes no modular sets.");
  });

  it("makes Crossbones' three sets a choice of two reward sets", () => {
    const state = openState(1, 2);
    state.encounterId = "crossbones";
    state.rewardSetIds = defaultRewardSetIdsOf("crossbones");
    expect(modularSetIdsOf("crossbones")).toEqual(["hydra_assault", "weap_master", "legions_of_hydra"]);
    expect(state.rewardSetIds).toEqual(["legions_of_hydra", "hydra_assault"]);
    const dialog = mapPageModelOf({ frame, state, glyph: null }).dialog!;
    expect(dialog.modulars.map((option) => option.locked)).toEqual([false, false, false]);
    expect(dialog.modulars.filter((option) => option.rewardSet).map((option) => option.id)).toEqual([
      "hydra_assault",
      "legions_of_hydra",
    ]);
    expect(dialog.modularHint).toBe("Every printed set is in play. Up to two pay Endeavor rewards.");
  });

  it("dims Launch with the package's own refusal when no encounter is chosen", () => {
    const state = openState();
    state.encounterId = null;
    state.rewardSetIds = [];
    const dialog = mapPageModelOf({ frame, state, glyph: null }).dialog!;
    expect(dialog.launch.enabled).toBe(false);
    expect(dialog.launch.reason).toBeTruthy();
  });

  it("shows no dialog without an open DZ", () => {
    const state = mapStateFor();
    state.run = aRun();
    state.loading = false;
    expect(mapPageModelOf({ frame, state, glyph: null }).dialog).toBeNull();
  });

  it("says why there is no run", () => {
    const state = mapStateFor();
    state.loading = false;
    state.failure = "missing";
    const model = mapPageModelOf({ frame, state, glyph: null });
    expect(model.realities).toEqual([]);
    expect(model.failed?.message).toBe("This run could not be found.");
    expect(model.failed?.backLabel).toBe("Back to the Helicarrier");
  });
});
