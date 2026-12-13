import { describe, expect, it } from "vitest";
import { PLAYABLE_CARDS, cardId, type CardId } from "@mc/content";
import { ASSET_POOL_ENTRIES } from "../data/assetPool.js";
import { ENDEAVOR_LMD_ADVANCED_FACE, ENDEAVOR_LMD_CARD_ID } from "../data/lmd.js";
import type { Specialization } from "../data/clearance.js";
import { ENCOUNTER_MODULAR_SETS, type RealityNumber } from "../data/realities.js";
import { tierCHeroesOf } from "../data/heroTiers.js";
import { suitUp } from "../run/suitUp.js";
import type { EndeavorAgent, EndeavorRun, RunEvent } from "../run/types.js";
import { deckOf, equipAsset, countedCardsOf } from "./deck.js";
import { withUndoEvent } from "./events.js";
import {
  attemptNumberOf,
  defaultHeroesOf,
  deployedAgentOf,
  engineDeckProblems,
  gameDifficultyOf,
  isRepeatPlay,
  launchCheck,
  launchEncounter,
  nodeIdOf,
  runForNode,
  seatOf,
} from "./launch.js";
import { settleEncounter } from "./settlement.js";
import { signatureCardsOf } from "./startingDeck.js";
import { realityOpenFor } from "./influence.js";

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
          heroCardIds: [run.agents[0].identityCardId, run.agents[1].identityCardId],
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

  it("refuses a DZ the chart does not print, and ones this build does not implement", () => {
    const run = aRun();
    expect(launchCheck(run, { ...RHINO, reality: 9 })).toMatchObject({
      ok: false,
      problems: [{ code: "unknown_drop_zone" }],
    });
    for (const [reality, dz] of [
      [4, 6],
      [5, 1],
      [6, 10],
    ] as const) {
      expect(launchCheck(run, { ...RHINO, reality, dz })).toMatchObject({
        ok: false,
        problems: [{ code: "drop_zone_not_implemented" }],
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
    // The launch judges the deployed deck rebuilt from signature + deckAssets, so corrupt the Assets it rebuilds from:
    // four copies of one Asset breaks the three-copy limit in the rebuilt deck.
    const duplicated = run.agents[0].deckAssets[0]!;
    const agent: EndeavorAgent = {
      ...run.agents[0],
      deckAssets: [...run.agents[0].deckAssets, duplicated, duplicated, duplicated],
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
        return { ...next, deck: { ...deckOf(next, []) } };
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

/** One rank-05 Clearance claim event, as the derivation reads it: access comes from these events alone. */
function lmdClaimEvent(run: EndeavorRun, agent: "A1" | "A2", specialization: Specialization): RunEvent {
  return {
    n: run.history.length + 1,
    at: NOW,
    kind: "clearance-claim",
    agent,
    result: "fixture claim",
    detail: { specialization, rank: 5, cost: 1000, card: null, masteryUnit: false },
  };
}

/** A run whose `agent` has crossed rank 05 in each named column: standard access, advanced on the second. */
function withLmd(run: EndeavorRun, agent: "A1" | "A2", columns: readonly Specialization[]): EndeavorRun {
  let next = run;
  for (const specialization of columns)
    next = { ...next, history: [...next.history, lmdClaimEvent(next, agent, specialization)] };
  return next;
}

describe("a Life Model Decoy at launch", () => {
  const hasLmd = (deck: readonly CardId[]): number =>
    deck.filter((id) => String(id) === String(ENDEAVOR_LMD_CARD_ID)).length;

  it("grants the standard copy to the seat that earned access, launch-only: the stored deck never holds it", () => {
    const run = withLmd(aRun(), "A1", ["commander"]);
    expect(launchCheck(run, choiceFor(1, "rhino"))).toEqual({ ok: true });

    const launched = launchEncounter(run, choiceFor(1, "rhino"), NOW);
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    const [first, second] = launched.plan.seats;
    expect(hasLmd(first!.deck)).toBe(1);
    expect(first!.grantedCardIds.map(String)).toContain(String(ENDEAVOR_LMD_CARD_ID));
    expect(first!.grantFaces).toBeUndefined();
    // Permanent and granted: the counted size is still the stored deck's, exactly as a Tech card behaves.
    const stored = run.agents[0].deck.cards.reduce((count, line) => count + line.quantity, 0);
    expect(first!.deck).toHaveLength(stored + 1);
    // The other seat earned nothing and carries nothing.
    expect(hasLmd(second!.deck)).toBe(0);
    expect(second!.grantedCardIds.map(String)).not.toContain(String(ENDEAVOR_LMD_CARD_ID));
    // Launch-only: access is derived, so neither the run's stored deck nor its Assets gain the card.
    expect(launched.run.agents[0].deck.cards.map((line) => String(line.cardId))).not.toContain(
      String(ENDEAVOR_LMD_CARD_ID),
    );
    expect(launched.run.agents[0].deckAssets).toEqual(run.agents[0].deckAssets);
    expect(launched.run.agents[0].generalAssets).toEqual(run.agents[0].generalAssets);
  });

  it("turns an advanced copy over to its Advanced face, replacing standard rather than beside it", () => {
    const run = withLmd(aRun(), "A2", ["commander", "cavalry"]);
    const launched = launchEncounter(run, choiceFor(1, "rhino"), NOW);
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    const [first, second] = launched.plan.seats;
    expect(hasLmd(first!.deck)).toBe(0);
    expect(hasLmd(second!.deck)).toBe(1);
    expect(second!.grantFaces).toEqual([{ cardId: ENDEAVOR_LMD_CARD_ID, face: ENDEAVOR_LMD_ADVANCED_FACE }]);
  });

  it("judges the seat-shaped deck: a second LMD copy in the seat is a problem the stored deck alone would miss", () => {
    const run = withLmd(aRun(), "A1", ["commander"]);
    const deployed = deployedAgentOf(run.agents[0], run.agents[0].identityCardId, []);
    const seat = seatOf(deployed, undefined, "standard");
    expect(engineDeckProblems(deployed, seat, PLAYABLE_CARDS)).toEqual([]);
    const doubled = { ...seat, deck: [...seat.deck, ENDEAVOR_LMD_CARD_ID] };
    expect(engineDeckProblems(deployed, doubled, PLAYABLE_CARDS).length).toBeGreaterThan(0);
    // And the plain seat, with no access named, is the seat the stored deck describes: no copy, no grant.
    const plain = seatOf(deployed);
    expect(hasLmd(plain.deck)).toBe(0);
    expect(plain.grantedCardIds.map(String)).not.toContain(String(ENDEAVOR_LMD_CARD_ID));
  });

  it("leaves a run with no access exactly as it was: no copy in any seat", () => {
    const launched = launchEncounter(aRun(), choiceFor(1, "rhino"), NOW);
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    for (const seat of launched.plan.seats) {
      expect(hasLmd(seat.deck)).toBe(0);
      expect(seat.grantedCardIds.map(String)).not.toContain(String(ENDEAVOR_LMD_CARD_ID));
      expect(seat.grantFaces).toBeUndefined();
    }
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

/** A hero's identity set at its printed quantities, as a count. */
const signatureCountOf = (identityCardId: CardId): number =>
  signatureCardsOf(identityCardId).reduce((total, entry) => total + entry.quantity, 0);

/** Writes a hero into one of A1's Reality 01 cells, as a completed recruit would. */
function withRecruit(run: EndeavorRun, tier: "B" | "A" | "S", hero: CardId): EndeavorRun {
  const agent = run.agents[0];
  const heroDocument = {
    ...agent.heroDocument,
    1: { ...agent.heroDocument[1], [tier]: { recruit: hero } },
  } as EndeavorAgent["heroDocument"];
  return { ...run, agents: [{ ...agent, heroDocument }, run.agents[1]] };
}

/** The heroes a run currently commands, in seat order. */
const currentHeroesOf = (run: EndeavorRun): readonly [CardId, CardId] => [
  run.agents[0].identityCardId,
  run.agents[1].identityCardId,
];

/** A run whose two Agents have both recruited a hero into `reality`'s Tier C, which opens that Reality. */
function withHeroIn(run: EndeavorRun, reality: RealityNumber): EndeavorRun {
  const taken = new Set(run.agents.map((agent) => String(agent.identityCardId)));
  const heroes = ROSTER.filter((hero) => !taken.has(String(hero.id))).slice(0, 2);
  const write = (agent: EndeavorAgent, hero: CardId): EndeavorAgent => ({
    ...agent,
    heroDocument: { ...agent.heroDocument, [reality]: { ...agent.heroDocument[reality], C: { recruit: hero } } },
  });
  return {
    ...run,
    agents: [write(run.agents[0], heroes[0]!.id), write(run.agents[1], heroes[1]!.id)],
  };
}

describe("seating a recruited hero", () => {
  it("seats each Agent's current hero by default and records both with the launch", () => {
    const run = aRun();
    const launched = launchEncounter(run, choiceFor(1, "rhino"), NOW);
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    const heroes = currentHeroesOf(run);
    expect(launched.plan.seats.map((seat) => seat.identityCardId)).toEqual([...heroes]);
    expect(launched.run.agents.map((agent) => agent.identityCardId)).toEqual([...heroes]);
    expect(launched.run.history.at(-1)).toMatchObject({
      kind: "launch",
      detail: { heroCardIds: heroes },
    });
  });

  it("seats a hero recruited in the Reality, swapping the identity set and keeping the package", () => {
    const run = aRun();
    const hero = ROSTER.find(
      (candidate) =>
        !run.agents.some((agent) => String(agent.identityCardId) === String(candidate.id)) &&
        signatureCountOf(candidate.id) === 15,
    )!;
    const recruited = withRecruit(run, "B", hero.id);
    const launched = launchEncounter(
      recruited,
      { ...choiceFor(1, "rhino"), heroCardIds: [hero.id, recruited.agents[1].identityCardId] },
      NOW,
    );
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;

    const before = run.agents[0];
    const after = launched.run.agents[0];
    expect(after.identityCardId).toBe(hero.id);
    // The owned Assets do not move: the starter package is the same 25 cards, in the same order.
    expect(after.deckAssets).toEqual(before.deckAssets);
    expect(after.generalAssets).toEqual(before.generalAssets);

    const quantityOf = (deck: EndeavorRun["agents"][number]["deck"], cardId_: CardId): number =>
      deck.cards
        .filter((line) => String(line.cardId) === String(cardId_))
        .reduce((total, line) => total + line.quantity, 0);
    for (const entry of signatureCardsOf(hero.id)) {
      expect(quantityOf(after.deck, entry.cardId)).toBe(entry.quantity);
    }
    for (const entry of signatureCardsOf(before.identityCardId)) {
      expect(quantityOf(after.deck, entry.cardId)).toBe(0);
    }
    expect(countedCardsOf(after.deck)).toBe(signatureCountOf(hero.id) + 25);
    expect(launched.plan.seats[0]!.identityCardId).toBe(hero.id);
    expect(launched.run.history.at(-1)).toMatchObject({
      detail: { heroCardIds: [hero.id, recruited.agents[1].identityCardId] },
    });
  });

  it("defaults each Agent to the hero it last commanded at that Reality", () => {
    const run = aRun();
    expect(defaultHeroesOf(run, 1)).toEqual(currentHeroesOf(run));

    const recruit = ROSTER[2]!.id;
    const recruited = withRecruit(run, "B", recruit);
    const launched = launchEncounter(
      recruited,
      { ...choiceFor(1, "rhino"), heroCardIds: [recruit, recruited.agents[1].identityCardId] },
      NOW,
    );
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    expect(defaultHeroesOf(launched.run, 1)).toEqual([recruit, launched.run.agents[1].identityCardId]);
    // The default is per Reality: nothing was deployed anywhere else.
    expect(defaultHeroesOf(launched.run, 2)).toEqual([null, null]);
  });

  it("refuses a hero not recruited in the Reality, and an empty seat", () => {
    const run = aRun();
    const stranger = ROSTER.find(
      (candidate) => !run.agents.some((agent) => String(agent.identityCardId) === String(candidate.id)),
    )!;
    expect(
      launchCheck(run, {
        ...choiceFor(1, "rhino"),
        heroCardIds: [stranger.id, run.agents[1].identityCardId],
      }),
    ).toMatchObject({ ok: false, problems: [{ code: "hero_locked" }] });
    expect(
      launchCheck(run, { ...choiceFor(1, "rhino"), heroCardIds: [null, run.agents[1].identityCardId] }),
    ).toMatchObject({ ok: false, problems: [{ code: "hero_not_seated" }] });
    // A hero cannot command both Agents.
    expect(
      launchCheck(run, {
        ...choiceFor(1, "rhino"),
        heroCardIds: [run.agents[0].identityCardId, run.agents[0].identityCardId],
      }),
    ).toMatchObject({ ok: false, problems: [{ code: "hero_locked" }] });
  });

  it("refuses a seat whose rebuilt deck would leave the 40-50 range", () => {
    const valkyrie = ROSTER.find((candidate) => signatureCountOf(candidate.id) === 16);
    if (!valkyrie) throw new Error("This build has no 16-card identity set to test the size refusal with.");
    const run = aRun();
    expect(signatureCountOf(run.agents[0].identityCardId)).toBe(15);

    // Ten distinct Basic Assets take A1's deck from 40 to the 50-card ceiling, one legal move at a time. Held by
    // title, not id: a unique card reprinted under a second code still duplicates the title already in the deck.
    const heldIds = new Set([
      ...signatureCardsOf(run.agents[0].identityCardId).map(String),
      ...run.agents[0].deckAssets.map((asset) => String(asset.cardId)),
    ]);
    const heldTitles = new Set(PLAYABLE_CARDS.filter((card) => heldIds.has(String(card.id))).map((card) => card.name));
    const basics = PLAYABLE_CARDS.filter(
      (card) =>
        card.type !== "hero_identity" &&
        "aspect" in card &&
        card.aspect === "basic" &&
        !("specificTo" in card) &&
        !heldTitles.has(card.name),
    )
      .filter((card, index, cards) => cards.findIndex((candidate) => candidate.name === card.name) === index)
      .slice(0, 10)
      .map((card) => card.id);
    let atCeiling = run;
    for (const id of basics) {
      const asset = { cardId: id, cardTier: null, source: "package" as const };
      const prepared: EndeavorRun = {
        ...atCeiling,
        agents: [
          { ...atCeiling.agents[0], generalAssets: [...atCeiling.agents[0].generalAssets, asset] },
          atCeiling.agents[1],
        ],
      };
      const equipped = equipAsset(prepared, "A1", asset, NOW);
      if (!equipped.ok) throw new Error(equipped.problems.map((problem) => problem.message).join(" "));
      atCeiling = equipped.run;
    }
    expect(countedCardsOf(atCeiling.agents[0].deck)).toBe(50);

    const recruited = withRecruit(atCeiling, "B", valkyrie.id);
    expect(
      launchCheck(recruited, {
        ...choiceFor(1, "rhino"),
        heroCardIds: [valkyrie.id, recruited.agents[1].identityCardId],
      }),
    ).toMatchObject({ ok: false, problems: [{ code: "deck_illegal" }] });
    // The same deck stays legal under the 15-card hero it was built for.
    expect(launchCheck(atCeiling, choiceFor(1, "rhino"))).toEqual({ ok: true });
  });
});

describe("Reality progression", () => {
  it("opens Reality 01 from Suit-Up and keeps later Realities closed until both Agents recruit there", () => {
    const run = aRun();
    expect(realityOpenFor(run, 1)).toBe(true);
    expect(realityOpenFor(run, 2)).toBe(false);
    expect(realityOpenFor(run, 3)).toBe(false);
  });

  it("never opens a Reality this build does not implement, even if a document names a hero there", () => {
    const run = aRun();
    const edited: EndeavorRun = {
      ...run,
      agents: run.agents.map((agent) => ({
        ...agent,
        heroDocument: { ...agent.heroDocument, 5: { ...agent.heroDocument[5], C: { recruit: ROSTER[2]!.id } } },
      })) as [EndeavorAgent, EndeavorAgent],
    };
    expect(realityOpenFor(edited, 5)).toBe(false);
  });

  it("refuses a launch in a Reality the run has not opened", () => {
    expect(
      launchCheck(aRun(), {
        reality: 2,
        dz: 1,
        scenarioId: "risky-business",
        modularSetIds: ["power_drain"],
        rewardModularSetIds: ["power_drain"],
      }),
    ).toMatchObject({ ok: false, problems: [{ code: "reality_locked" }] });
  });

  it("launches Reality 02 once both Agents have recruited a hero there", () => {
    const run = withHeroIn(aRun(), 2);
    expect(realityOpenFor(run, 2)).toBe(true);
    const launched = launchEncounter(
      run,
      {
        reality: 2,
        dz: 1,
        scenarioId: "risky-business",
        modularSetIds: ["power_drain"],
        rewardModularSetIds: ["power_drain"],
      },
      NOW,
    );
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    expect(launched.run.activeAttempt).toMatchObject({ reality: 2, dz: 1, scenarioId: "risky-business" });
    // The launch commands the Reality 02 heroes, not the Reality 01 starting ones.
    expect(launched.run.history.at(-1)).toMatchObject({
      detail: {
        heroCardIds: [run.agents[0].heroDocument[2].C.recruit, run.agents[1].heroDocument[2].C.recruit],
      },
    });
  });

  it("launches Reality 03's Expert II rows through the existing difficulty mapping", () => {
    const run = withHeroIn(aRun(), 3);
    expect(realityOpenFor(run, 3)).toBe(true);
    const launched = launchEncounter(
      run,
      {
        reality: 3,
        dz: 6,
        scenarioId: "rhino",
        modularSetIds: ["bomb_scare"],
        rewardModularSetIds: ["bomb_scare"],
      },
      NOW,
    );
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    expect(launched.plan.difficultySets).toEqual({ standard: "standard_ii", expert: "expert_ii" });
    expect(launched.run.activeAttempt).toMatchObject({ reality: 3, dz: 6, difficulty: "expert-ii" });
  });

  it("opens Reality 04's five Expert II rows and leaves its five Heroic rows out of the build", () => {
    const run = withHeroIn(aRun(), 4);
    expect(realityOpenFor(run, 4)).toBe(true);
    const launched = launchEncounter(
      run,
      {
        reality: 4,
        dz: 5,
        scenarioId: "infiltrate-the-museum",
        modularSetIds: ["menagerie_medley"],
        rewardModularSetIds: ["menagerie_medley"],
      },
      NOW,
    );
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    expect(launched.plan.difficultySets).toEqual({ standard: "standard_ii", expert: "expert_ii" });
    // Reality 04 DZ-6..10 print Heroic I, which this build does not run.
    expect(
      launchCheck(run, {
        reality: 4,
        dz: 6,
        scenarioId: "infiltrate-the-museum",
        modularSetIds: ["menagerie_medley"],
        rewardModularSetIds: ["menagerie_medley"],
      }),
    ).toMatchObject({ ok: false, problems: [{ code: "drop_zone_not_implemented" }] });
  });
});
