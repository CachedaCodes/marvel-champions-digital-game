import { describe, expect, it } from "vitest";
import { cardId, type CardId } from "@mc/content";
import { ASSET_POOL_ENTRIES } from "../data/assetPool.js";
import { ENCOUNTER_MODULAR_SETS } from "../data/realities.js";
import { tierCHeroesOf } from "../data/heroTiers.js";
import { suitUp } from "../run/suitUp.js";
import type { EndeavorAgent, EndeavorRun } from "../run/types.js";
import { deckOf, equipAsset } from "./deck.js";
import { withUndoEvent } from "./events.js";
import {
  attemptNumberOf,
  gameDifficultyOf,
  isRepeatPlay,
  launchCheck,
  launchEncounter,
  nodeIdOf,
  runForNode,
  seatOf,
} from "./launch.js";
import { settleEncounter } from "./settlement.js";

const ROSTER = tierCHeroesOf();
const NOW = "2026-12-09T10:00:00.000Z";

function aRun(seed = 4242): EndeavorRun {
  const result = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!result.ok) throw new Error(result.problems.join(" "));
  return result.run;
}

/** A Justice Asset in A1's deck, so the seat has an off-Aspect copy the engine must be told is granted. */
const JUSTICE = ASSET_POOL_ENTRIES.find(
  (entry) => entry.aspect === "justice" && entry.quantity > 0 && entry.cardTier !== null,
)!;

function withJusticeAsset(run: EndeavorRun): EndeavorRun {
  const agent = run.agents[0];
  const withUnlock: EndeavorAgent = {
    ...agent,
    unlockedAspects: [...agent.unlockedAspects, "justice"],
    generalAssets: [{ cardId: JUSTICE.cardId as CardId, cardTier: JUSTICE.cardTier!, source: "pool" }],
  };
  const prepared: EndeavorRun = { ...run, agents: [withUnlock, run.agents[1]] };
  const equipped = equipAsset(prepared, "A1", prepared.agents[0].generalAssets[0]!, NOW);
  if (!equipped.ok) throw new Error(equipped.problems.map((problem) => problem.message).join(" "));
  return equipped.run;
}

const RHINO = {
  reality: 1,
  dz: 1,
  scenarioId: "rhino",
  modularSetIds: ["bomb_scare"],
  rewardModularSetIds: ["bomb_scare"],
} as const;

/** A legal choice for a playable encounter: the printed sets, the first two counted as rewards. */
function choiceFor(dz: 1 | 2 | 3, scenarioId: string, rewardModularSetIds?: readonly string[]) {
  const modularSetIds = ENCOUNTER_MODULAR_SETS[scenarioId] ?? [];
  return {
    reality: 1,
    dz,
    scenarioId,
    modularSetIds,
    rewardModularSetIds: rewardModularSetIds ?? modularSetIds.slice(0, 2),
  };
}

/**
 * A run whose record already holds one launched and settled Attempt at this Reality × DZ, built straight into the history:
 * the record is the authority for "cleared", so no game has to be played to test it.
 */
function withSettlement(run: EndeavorRun, reality: number, dz: number, outcome: "win" | "loss"): EndeavorRun {
  const nodeId = nodeIdOf(run.id, reality, dz, 1);
  const launchN = run.history.length + 1;
  const settleN = run.history.length + 2;
  return {
    ...run,
    history: [
      ...run.history,
      {
        n: launchN,
        at: NOW,
        kind: "launch",
        agent: "shared",
        result: `Launched at ${nodeId}`,
        detail: {
          nodeId,
          reality,
          dz,
          attempt: 1,
          scenarioId: "rhino",
          modularSetIds: ["bomb_scare"],
          rewardModularSetIds: ["bomb_scare"],
          seed: 1,
        },
      },
      {
        n: settleN,
        at: NOW,
        kind: "settle",
        agent: "shared",
        result: outcome === "win" ? "Settled: the Drop Zone was cleared." : "Settled: the Encounter was lost.",
        detail: {
          nodeId,
          reality,
          dz,
          attempt: 1,
          scenarioId: "rhino",
          difficulty: "standard",
          seed: 1,
          outcome,
          xp: { A1: 0, A2: 0 },
          cards: { A1: [], A2: [] },
          shawarma: 0,
          rolls: null,
          techBefore: { A1: null, A2: null },
          techAfter: { A1: null, A2: null },
          lossStreakBefore: { A1: 0, A2: 0 },
        },
      },
    ],
  };
}

describe("node ids and attempts", () => {
  it("names the attempt the way the campaign input does", () => {
    expect(nodeIdOf("run-1", 1, 2, 3)).toBe("run-1/R-01/DZ-2/3");
    expect(nodeIdOf("run-9", 6, 10, 1)).toBe("run-9/R-06/DZ-10/1");
    // Two runs launching the same DZ at their first attempt are two different keys.
    expect(nodeIdOf("run-a", 1, 1, 1)).not.toBe(nodeIdOf("run-b", 1, 1, 1));
  });

  it("counts the launches at that Reality × DZ, not every launch", () => {
    const once = launchEncounter(aRun(), RHINO, NOW);
    expect(once.ok).toBe(true);
    if (!once.ok) return;
    expect(attemptNumberOf(once.run, 1, 1)).toBe(2);
    expect(attemptNumberOf(once.run, 1, 2)).toBe(1);
    const twice = launchEncounter(once.run, RHINO, NOW);
    expect(twice.ok).toBe(true);
    if (!twice.ok) return;
    expect(attemptNumberOf(twice.run, 1, 1)).toBe(3);
    expect(twice.plan.nodeId).toBe("run-1/R-01/DZ-1/2");
    expect(twice.plan.attempt).toBe(2);
  });
});

describe("the printed difficulty", () => {
  it("maps every label to its modes and difficulty sets", () => {
    expect(gameDifficultyOf("standard")).toEqual({ difficulty: "standard", modes: {} });
    expect(gameDifficultyOf("standard-ii")).toEqual({
      difficulty: "standard",
      modes: {},
      difficultySets: { standard: "standard_ii" },
    });
    expect(gameDifficultyOf("expert")).toEqual({ difficulty: "expert", modes: { expert: true } });
    expect(gameDifficultyOf("expert-ii")).toEqual({
      difficulty: "expert",
      modes: { expert: true },
      difficultySets: { standard: "standard_ii", expert: "expert_ii" },
    });
    expect(gameDifficultyOf("heroic-i")).toEqual({
      difficulty: "expert",
      modes: { expert: true, heroic: 1 },
      difficultySets: { standard: "standard_ii", expert: "expert_ii" },
    });
    expect(gameDifficultyOf("heroic-ii").modes).toEqual({ expert: true, heroic: 2 });
    expect(gameDifficultyOf("heroic-iii").modes).toEqual({ expert: true, heroic: 3 });
    // The rulebook's "Heroic Mode (using Expert II)": Heroic is Expert II plus the heroic level, never plain Standard.
    expect(gameDifficultyOf("heroic-iii").difficulty).toBe("expert");
    expect(gameDifficultyOf("heroic-iii").difficultySets).toEqual({ standard: "standard_ii", expert: "expert_ii" });
  });
});

describe("launchCheck", () => {
  it("accepts Reality 01 DZ-1..3", () => {
    const run = aRun();
    expect(launchCheck(run, choiceFor(1, "rhino"))).toEqual({ ok: true });
    expect(launchCheck(run, choiceFor(2, "absorbing-man"))).toEqual({ ok: true });
    expect(launchCheck(run, choiceFor(3, "klaw"))).toEqual({ ok: true });
  });

  it("refuses a DZ the chart does not print, and one the slice cannot run", () => {
    const run = aRun();
    expect(launchCheck(run, { ...RHINO, reality: 9 })).toMatchObject({
      ok: false,
      problems: [{ code: "unknown_drop_zone" }],
    });
    for (const [reality, dz] of [
      [1, 4],
      [1, 10],
      [2, 1],
    ] as const) {
      expect(launchCheck(run, { ...RHINO, reality, dz })).toMatchObject({
        ok: false,
        problems: [{ code: "drop_zone_not_playable" }],
      });
    }
  });

  it("refuses a scenario that is not one of the DZ's printed encounters", () => {
    expect(launchCheck(aRun(), { ...RHINO, scenarioId: "klaw" })).toMatchObject({
      ok: false,
      problems: [{ code: "unknown_encounter" }],
    });
    // Klaw is a DZ-3 encounter, and DZ-3 is playable.
    expect(launchCheck(aRun(), choiceFor(3, "klaw"))).toEqual({ ok: true });
  });

  it("refuses a modular list that is not the encounter's own printed list", () => {
    const run = aRun();
    // Crossbones brings three sets; a Rhino launch's one is not one of them.
    expect(
      launchCheck(run, { ...choiceFor(2, "crossbones"), modularSetIds: ["bomb_scare"], rewardModularSetIds: [] }),
    ).toMatchObject({ ok: false, problems: [{ code: "modular_mismatch" }] });
    // A shorter list is refused too: the game's own modular count would refuse it after the attempt was saved.
    expect(launchCheck(run, { ...choiceFor(1, "rhino"), modularSetIds: [], rewardModularSetIds: [] })).toMatchObject({
      ok: false,
      problems: [{ code: "modular_mismatch" }],
    });
  });

  it("refuses duplicate modular sets, a reward set out of play, and more than two reward sets", () => {
    const run = aRun();
    expect(launchCheck(run, { ...RHINO, modularSetIds: ["bomb_scare", "bomb_scare"] })).toMatchObject({
      ok: false,
      problems: [{ code: "modular_mismatch" }],
    });
    expect(launchCheck(run, { ...RHINO, rewardModularSetIds: ["under_attack"] })).toMatchObject({
      ok: false,
      problems: [{ code: "modular_mismatch" }],
    });
    expect(
      launchCheck(run, {
        ...choiceFor(2, "crossbones"),
        rewardModularSetIds: ["hydra_assault", "weap_master", "legions_of_hydra"],
      }),
    ).toMatchObject({ ok: false, problems: [{ code: "too_many_reward_sets" }] });
  });

  it("refuses a launch while a Settlement draft is pending", () => {
    const launched = launchEncounter(aRun(), RHINO, NOW);
    if (!launched.ok) throw new Error(launched.problems.map((problem) => problem.message).join(" "));
    const settled = settleEncounter(
      launched.run,
      {
        nodeId: launched.run.activeAttempt!.nodeId,
        outcome: { result: "win", reason: "villainDefeated" },
        minionsDefeated: { A1: [], A2: [] },
        sideSchemesDefeated: 0,
      },
      NOW,
    );
    if (settled.kind !== "draft") throw new Error(`expected a draft, got ${settled.kind}`);
    expect(launchCheck(settled.run, choiceFor(3, "klaw"))).toMatchObject({
      ok: false,
      problems: [{ code: "settlement_pending" }],
    });
  });
});

describe("the launch itself", () => {
  it("seats both Agents with their run decks and carries the DZ, campaign context and seed", () => {
    const run = aRun(77);
    const launched = launchEncounter(run, choiceFor(2, "crossbones"), NOW, undefined);
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    const { plan } = launched;

    expect(plan.nodeId).toBe("run-1/R-01/DZ-2/1");
    expect(plan.campaign.campaignId).toBe("endeavor");
    expect(plan.campaign.nodeId).toBe(plan.nodeId);
    expect(plan.campaign.definitionVersion).toBe("3");
    expect(plan.campaign.modes.campaign?.campaignId).toBe("endeavor");
    expect(plan.modes.campaign?.campaignId).toBe("endeavor");
    expect(plan.seats).toHaveLength(2);
    expect(plan.seats[0]!.identityCardId).toBe(run.agents[0].identityCardId);
    expect(plan.seats[0]!.aspects).toEqual(["aggression"]);
    expect(plan.seats[0]!.deck.length).toBeGreaterThanOrEqual(40);
    // Both decks are the run's own stored decks, expanded one copy per entry.
    const stored = run.agents[0].deck.cards.reduce((count, line) => count + line.quantity, 0);
    expect(plan.seats[0]!.deck).toHaveLength(stored);
    expect(plan.campaign.seats).toEqual(plan.seats);
    expect(plan.campaign.log.perSeat.map((seat) => seat.seatNumber)).toEqual([1, 2]);
    expect(plan.campaign.log.perSeat[0]!.fields.xp).toEqual({ kind: "number", value: 0 });
    expect(plan.seed).toBeTypeOf("number");
    // The attempt is on the run, and the seed was drawn from the run's stream exactly once.
    expect(launched.run.activeAttempt).toMatchObject({
      nodeId: plan.nodeId,
      reality: 1,
      dz: 2,
      attempt: 1,
      scenarioId: "crossbones",
      seed: plan.seed,
    });
    expect(launched.run.shared.rng.draws).toBe(1);
    expect(launched.run.shared.rolls.at(-1)?.purpose).toBe(`launch:seed:${plan.nodeId}`);
    expect(launched.run.history.at(-1)).toMatchObject({
      kind: "launch",
      agent: "shared",
      detail: { nodeId: plan.nodeId, reality: 1, dz: 2, attempt: 1, seed: plan.seed },
    });
  });

  it("grants every off-Aspect copy, counted toward 40–50, and passes the engine's own validator", () => {
    const launched = launchEncounter(withJusticeAsset(aRun()), RHINO, NOW);
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    const seat = launched.plan.seats[0]!;
    expect(seat.grantedCardIds.filter((id) => String(id) === String(JUSTICE.cardId))).toHaveLength(1);
    expect(seat.grantDeckSizes).toEqual([{ cardId: JUSTICE.cardId, deckSize: "counted" }]);
    // The other seat is untouched: its package is all Aggression or Basic, so no grant at all.
    expect(launched.plan.seats[1]!.grantedCardIds).toEqual([]);
    expect(launched.plan.seats[1]!.grantDeckSizes).toBeUndefined();
  });

  it("draws a different seed per attempt and never advances the stream on a refusal", () => {
    const refused = launchCheck(aRun(), { ...RHINO, reality: 2, dz: 1 });
    expect(refused.ok).toBe(false);
    const run = aRun();
    expect(run.shared.rng.draws).toBe(0);
    expect(run.shared.rolls).toEqual([]);

    const first = launchEncounter(run, RHINO, NOW);
    if (!first.ok) throw new Error("unreachable");
    const second = launchEncounter(first.run, RHINO, NOW);
    if (!second.ok) throw new Error("unreachable");
    expect(second.plan.seed).not.toBe(first.plan.seed);
    expect(second.run.shared.rolls).toHaveLength(2);
    expect(second.plan.nodeId).toBe("run-1/R-01/DZ-1/2");
  });

  it("finds the run a finished game names", () => {
    const launched = launchEncounter(aRun(), RHINO, NOW);
    if (!launched.ok) throw new Error("unreachable");
    expect(runForNode([aRun(1), launched.run], launched.plan.nodeId)?.id).toBe(launched.run.id);
    expect(runForNode([aRun(1)], "run-1/R-01/DZ-1/9")).toBeNull();
  });

  it("refuses an illegal deck before drawing anything", () => {
    const run = aRun();
    const agent: EndeavorAgent = {
      ...run.agents[0],
      deck: { ...run.agents[0].deck, cards: [{ cardId: cardId("01001a") as CardId, quantity: 1 }] },
    };
    const broken: EndeavorRun = { ...run, agents: [agent, run.agents[1]] };
    const check = launchCheck(broken, RHINO);
    expect(check.ok).toBe(false);
    if (check.ok) return;
    expect(check.problems.every((problem) => problem.code === "deck_illegal")).toBe(true);
    // A refused launch leaves the run exactly as it was.
    const launched = launchEncounter(broken, RHINO, NOW);
    expect(launched.ok).toBe(false);
  });
});

describe("a held SHIELD Tech card at launch", () => {
  it("is granted, exempt from the range, and turned over to its Enhanced face when flipped", () => {
    const TECH = cardId("27182a");
    const base = aRun();
    const withTech = (enhanced: boolean): EndeavorRun => {
      const agents = base.agents.map((agent) => {
        if (agent.id !== "A1") return agent;
        const next: EndeavorAgent = { ...agent, shieldTech: { cardId: TECH, enhanced } };
        return { ...next, deck: { ...deckOf(next) } };
      }) as [EndeavorAgent, EndeavorAgent];
      return { ...base, agents };
    };

    const plain = seatOf(withTech(false).agents[0]);
    expect(plain.deck.filter((cardId) => String(cardId) === String(TECH))).toHaveLength(1);
    expect(plain.grantedCardIds.map(String)).toContain(String(TECH));
    expect(plain.grantFaces).toBeUndefined();
    expect(launchCheck(withTech(false), choiceFor(1, "rhino"))).toEqual({ ok: true });

    const flipped = seatOf(withTech(true).agents[0]);
    expect(flipped.grantFaces).toEqual([{ cardId: TECH, face: "Compact Darts" }]);
  });
});

describe("repeat plays", () => {
  it("counts only a settled win that still stands, at that Reality × DZ", () => {
    const fresh = aRun();
    expect(isRepeatPlay(fresh, 1, 1)).toBe(false);

    const won = withSettlement(fresh, 1, 1, "win");
    expect(isRepeatPlay(won, 1, 1)).toBe(true);
    expect(isRepeatPlay(won, 1, 2)).toBe(false);

    const lost = withSettlement(fresh, 1, 1, "loss");
    expect(isRepeatPlay(lost, 1, 1)).toBe(false);

    // The record keeps the settle event; the undo is what makes the win stop standing.
    const settleN = won.history.at(-1)!.n;
    const undone = { ...won, history: withUndoEvent(won.history, NOW, settleN) };
    expect(isRepeatPlay(undone, 1, 1)).toBe(false);
  });

  it("lets a repeat bring one or two of the encounter's own printed sets", () => {
    const run = withSettlement(aRun(), 1, 2, "win");
    const printed = ENCOUNTER_MODULAR_SETS["crossbones"]!;
    for (const selected of [printed.slice(0, 1), printed.slice(0, 2)]) {
      expect(
        launchCheck(run, {
          reality: 1,
          dz: 2,
          scenarioId: "crossbones",
          modularSetIds: selected,
          rewardModularSetIds: selected,
        }),
      ).toEqual({ ok: true });
    }
  });

  it("refuses more than two sets, one outside the printed list, and an empty repeat", () => {
    const run = withSettlement(aRun(), 1, 2, "win");
    const printed = ENCOUNTER_MODULAR_SETS["crossbones"]!;
    expect(
      launchCheck(run, {
        reality: 1,
        dz: 2,
        scenarioId: "crossbones",
        modularSetIds: printed,
        rewardModularSetIds: printed.slice(0, 2),
      }),
    ).toMatchObject({ ok: false, problems: [{ code: "too_many_modular_sets" }] });
    expect(
      launchCheck(run, {
        reality: 1,
        dz: 2,
        scenarioId: "crossbones",
        modularSetIds: ["bomb_scare"],
        rewardModularSetIds: [],
      }),
    ).toMatchObject({ ok: false, problems: [{ code: "modular_mismatch" }] });
    expect(
      launchCheck(run, {
        reality: 1,
        dz: 2,
        scenarioId: "crossbones",
        modularSetIds: [],
        rewardModularSetIds: [],
      }),
    ).toMatchObject({ ok: false, problems: [{ code: "modular_mismatch" }] });
  });

  it("keeps a loss a first play, so the next Attempt still sends the whole printed list", () => {
    const lost = withSettlement(aRun(), 1, 2, "loss");
    expect(isRepeatPlay(lost, 1, 2)).toBe(false);
    expect(
      launchCheck(lost, {
        reality: 1,
        dz: 2,
        scenarioId: "crossbones",
        modularSetIds: ENCOUNTER_MODULAR_SETS["crossbones"]!.slice(0, 1),
        rewardModularSetIds: [],
      }),
    ).toMatchObject({ ok: false, problems: [{ code: "modular_mismatch" }] });
    expect(launchCheck(lost, choiceFor(2, "crossbones"))).toEqual({ ok: true });
  });

  it("accepts an empty list for an encounter that prints no modular sets", () => {
    const run = withSettlement(aRun(), 1, 1, "win");
    expect(
      launchCheck(run, { reality: 1, dz: 1, scenarioId: "breakout", modularSetIds: [], rewardModularSetIds: [] }),
    ).toEqual({ ok: true });
  });

  it("launches a repeat with only the chosen sets, and records and pays exactly those", () => {
    const run = withSettlement(aRun(), 1, 2, "win");
    const chosen = ["legions_of_hydra"];
    const launched = launchEncounter(
      run,
      { reality: 1, dz: 2, scenarioId: "crossbones", modularSetIds: chosen, rewardModularSetIds: chosen },
      NOW,
    );
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    expect(launched.plan.modularSetIds).toEqual(chosen);
    expect(launched.plan.rewardModularSetIds).toEqual(chosen);
    expect(launched.run.activeAttempt).toMatchObject({
      attempt: 2,
      modularSetIds: chosen,
      rewardModularSetIds: chosen,
    });
    expect(launched.run.history.at(-1)).toMatchObject({
      kind: "launch",
      detail: { modularSetIds: chosen, rewardModularSetIds: chosen },
    });
  });
});
