import { describe, expect, it } from "vitest";
import { PLAYABLE_CARDS, cardId, type CardId } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  ENCOUNTER_GROUPS,
  achievementProgressOf,
  bucketKeyOf,
  countedCardsOf,
  decorationsOf,
  deployedAgentOf,
  dropZoneOf,
  equipAsset,
  equipMasteryCard,
  launchCheck,
  launchEncounter,
  loadoutCostOf,
  loadoutOf,
  masteryDeckRemainingOf,
  masteryUnitsBreakdownOf,
  masteryUnitsOf,
  poolCopies,
  possessedMasteryOf,
  signatureCardsOf,
  suitUp,
  swapAspectsCheck,
  takeMasteryCard,
  tierCHeroesOf,
  unequipAsset,
  unequipMasteryCard,
  validateRunDeck,
  withAchievementPayments,
  withUndoEvent,
  type AchievementPaymentDetail,
  type AgentId,
  type EndeavorAgent,
  type EndeavorRun,
  type RealityNumber,
  type RunEvent,
  type SettlementDetail,
} from "../index.js";

/**
 * Mastery Units and the Mastery loadout (ticket 23, seam 1): the derived Unit balance from all three sources —
 * completed Realities (including a pre-ticket-21 record whose wins complete a Reality with no payment events),
 * Decorations, and Clearance ranks 09–10 — free possession from the shared deck, capacity-gated equipping, the
 * loadout derived from its events, and equipped cards joining the launched deck counted toward 40–50.
 */
const NOW = "2026-12-13T10:00:00.000Z";
const ROSTER = tierCHeroesOf();

const BRAINSTORM = cardId("16150"); // Unit Cost 1
const CALCULATE = cardId("16154"); // Unit Cost 2
const CLOSE_CALL = cardId("16158"); // Unit Cost 3
const WING_IT = cardId("16156"); // Unit Cost 2
const GRAND_STRATEGY = cardId("16174"); // Unit Cost 7
const ARMOR_PLATING = cardId("16162"); // Unit Cost 4, but a Milano mod: never in the Mastery deck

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

const agentOf = (run: EndeavorRun, id: AgentId): EndeavorAgent => run.agents.find((agent) => agent.id === id)!;

const withAgent = (run: EndeavorRun, id: AgentId, agent: EndeavorAgent): EndeavorRun => ({
  ...run,
  agents: run.agents.map((current) => (current.id === id ? agent : current)) as [EndeavorAgent, EndeavorAgent],
});

const pushEvent = (run: EndeavorRun, event: Omit<RunEvent, "n">): EndeavorRun => ({
  ...run,
  history: [...run.history, { n: run.history.length + 1, ...event }],
});

/** A fabricated standing victory carrying exactly what the derivations read (the achievements test's fixture). */
function fabricatedWin(run: EndeavorRun, reality: RealityNumber, dz: number): EndeavorRun {
  const group = (dz <= 5 ? dz : dz - 5) as 1 | 2 | 3 | 4 | 5;
  const detail: SettlementDetail = {
    nodeId: `fabricated-${run.history.length + 1}`,
    reality,
    dz,
    attempt: 1,
    scenarioId: ENCOUNTER_GROUPS[group].scenarioIds[0]!,
    difficulty: dropZoneOf(reality, dz)?.difficulty ?? "standard",
    seed: 1,
    outcome: "win",
    xp: { A1: 0, A2: 0 },
    cards: { A1: [], A2: [] },
    shawarma: 0,
    rolls: null,
    techBefore: { A1: null, A2: null },
    techAfter: { A1: null, A2: null },
    lossStreakBefore: { A1: 0, A2: 0 },
    modularSetIds: [],
  };
  return pushEvent(run, { at: NOW, kind: "settle", agent: "shared", result: "fabricated", detail });
}

/** Reality 01 completed by its Tier-S boxes alone (DZ 9, DZ 10, then the shared DZ 9/10 box): 1 Unit per Agent. */
function withReality01(run: EndeavorRun): EndeavorRun {
  let next = run;
  for (const dz of [9, 10, 9]) next = fabricatedWin(next, 1, dz);
  return next;
}

/** One standing Decoration payment event, as a settlement or hub cause would have recorded it. */
function withDecorationPayment(run: EndeavorRun, agents: readonly AgentId[], decoration: string): EndeavorRun {
  const detail: AchievementPaymentDetail = {
    lineId: "collect-all-basic-assets",
    block: "assets",
    agents,
    xp: 1000,
    lootTier: null,
    cause: 1,
    decoration,
    masteryUnits: 1,
  };
  return pushEvent(run, {
    at: NOW,
    kind: "achievement",
    agent: agents.length === 1 ? agents[0]! : "shared",
    result: "fabricated payment",
    detail,
  });
}

/** One fabricated Clearance claim at a Mastery rank (09/10), as `claimClearanceRank` would have recorded it. */
function withClearanceUnit(
  run: EndeavorRun,
  agent: AgentId,
  specialization: "commander" | "cavalry" | "infiltrator" | "tactician",
  rank: 9 | 10,
): EndeavorRun {
  return pushEvent(run, {
    at: NOW,
    kind: "clearance-claim",
    agent,
    result: "fabricated claim",
    detail: { specialization, rank, cost: 10000, card: null, masteryUnit: true },
  });
}

/** A1 has three Units (Reality 01 + one Decoration + Clearance rank 09); A2 has one (the Reality). */
function runWithUnits(): EndeavorRun {
  let run = withReality01(aRun());
  run = withDecorationPayment(run, ["A1"], "Tools of the Trade");
  run = withClearanceUnit(run, "A1", "commander", 9);
  return run;
}

const codesOf = (outcome: { ok: boolean; problems?: readonly { code: string }[] }): readonly string[] =>
  outcome.ok ? [] : (outcome.problems ?? []).map((problem) => problem.code);

const RHINO = {
  reality: 1,
  dz: 1,
  scenarioId: "rhino",
  modularSetIds: ["bomb_scare"],
  rewardModularSetIds: ["bomb_scare"],
} as const;

/** Equips `count` spare Basic Assets (fresh titles) on A1, one legal ordinary move at a time. */
function equipSpareBasics(run: EndeavorRun, count: number): EndeavorRun {
  const heldIds = new Set([
    ...signatureCardsOf(run.agents[0].identityCardId).map((entry) => String(entry.cardId)),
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
    .slice(0, count)
    .map((card) => card.id);
  let next = run;
  for (const id of basics) {
    const asset = { cardId: id, cardTier: null, source: "package" as const };
    const prepared: EndeavorRun = {
      ...next,
      agents: [{ ...next.agents[0], generalAssets: [...next.agents[0].generalAssets, asset] }, next.agents[1]],
    };
    const equipped = equipAsset(prepared, "A1", asset, NOW);
    if (!equipped.ok) throw new Error(equipped.problems.map((problem) => problem.message).join(" "));
    next = equipped.run;
  }
  return next;
}

/** Writes a hero into A1's Reality 01 Tier-B cell, as a completed recruit would. */
function withRecruit(run: EndeavorRun, hero: CardId): EndeavorRun {
  const agent = run.agents[0];
  const heroDocument = {
    ...agent.heroDocument,
    1: { ...agent.heroDocument[1], B: { recruit: hero } },
  } as EndeavorAgent["heroDocument"];
  return { ...run, agents: [{ ...agent, heroDocument }, run.agents[1]] };
}

/** A run whose two Agents have both recruited a hero into Reality 02's Tier C, which opens that Reality. */
function withHeroInReality2(run: EndeavorRun): EndeavorRun {
  const taken = new Set(run.agents.map((agent) => String(agent.identityCardId)));
  const heroes = ROSTER.filter((hero) => !taken.has(String(hero.id))).slice(0, 2);
  const write = (agent: EndeavorAgent, hero: CardId): EndeavorAgent => ({
    ...agent,
    heroDocument: { ...agent.heroDocument, 2: { ...agent.heroDocument[2], C: { recruit: hero } } },
  });
  return { ...run, agents: [write(run.agents[0], heroes[0]!.id), write(run.agents[1], heroes[1]!.id)] };
}

const VALKYRIE = cardId("25001a"); // the Tier-C hero whose identity set prints 16 cards

describe("the derived Unit balance", () => {
  it("starts every Agent at zero: no starting amount is printed", () => {
    const run = aRun();
    expect(masteryUnitsBreakdownOf(run, "A1")).toEqual({ realities: 0, decorations: 0, clearance: 0, total: 0 });
    expect(masteryUnitsOf(run, "A2")).toBe(0);
  });

  it("counts a completed Reality from standing wins alone, with no payment events (a pre-ticket-21 record)", () => {
    let run = fabricatedWin(aRun(), 1, 9);
    run = fabricatedWin(run, 1, 10);
    expect(achievementProgressOf(run).completedRealities).toEqual([]);
    expect(masteryUnitsOf(run, "A1")).toBe(0);

    run = fabricatedWin(run, 1, 9); // the shared Tier-S box is the last one standing
    expect(achievementProgressOf(run).completedRealities).toEqual([1]);
    expect(run.history.some((event) => event.kind === "achievement")).toBe(false);
    expect(masteryUnitsBreakdownOf(run, "A1")).toEqual({ realities: 1, decorations: 0, clearance: 0, total: 1 });
    expect(masteryUnitsBreakdownOf(run, "A2")).toEqual({ realities: 1, decorations: 0, clearance: 0, total: 1 });
  });

  it("unmarks the Reality Unit when the completing settlement is undone", () => {
    const run = withReality01(aRun());
    expect(masteryUnitsOf(run, "A1")).toBe(1);
    const undone = { ...run, history: withUndoEvent(run.history, NOW, run.history.at(-1)!.n) };
    expect(masteryUnitsOf(undone, "A1")).toBe(0);
  });

  it("counts each standing Decoration payment once for the Agents it paid", () => {
    const both = withDecorationPayment(aRun(), ["A1", "A2"], "Tools of the Trade");
    expect(masteryUnitsBreakdownOf(both, "A1")).toEqual({ realities: 0, decorations: 1, clearance: 0, total: 1 });
    expect(masteryUnitsOf(both, "A2")).toBe(1);

    const solo = withDecorationPayment(aRun(), ["A2"], "Helicarrier Operations");
    expect(masteryUnitsOf(solo, "A1")).toBe(0);
    expect(masteryUnitsOf(solo, "A2")).toBe(1);
  });

  it("derives a Decoration from a completed block before any payment back-pays it, and never counts it twice", () => {
    // Every pool card granted (fabricated purchases): the Assets block completes for both Agents, but on this
    // pre-ticket-21 record no payment event has ever been written for it.
    let run = aRun();
    for (const entry of ASSET_POOL_ENTRIES) {
      run = pushEvent(run, {
        at: NOW,
        kind: "purchase",
        agent: "A1",
        result: "fabricated purchase",
        detail: { bucket: bucketKeyOf(entry), cost: 0 },
      });
    }
    expect(decorationsOf(run, "A1")).toEqual([]);
    expect(masteryUnitsBreakdownOf(run, "A1").decorations).toBe(1);
    expect(masteryUnitsBreakdownOf(run, "A2").decorations).toBe(1);

    const backpaid = withAchievementPayments(run, NOW);
    expect(decorationsOf(backpaid, "A1")).toContain("Tools of the Trade");
    // The payment now stands beside the derived completion: the Unit is still one, never two.
    expect(masteryUnitsBreakdownOf(backpaid, "A1").decorations).toBe(1);
    expect(masteryUnitsBreakdownOf(backpaid, "A2").decorations).toBe(1);
  });

  it("counts Clearance ranks 09 and 10 per claiming Agent", () => {
    let run = withClearanceUnit(aRun(), "A1", "commander", 9);
    run = withClearanceUnit(run, "A1", "commander", 10);
    run = withClearanceUnit(run, "A2", "tactician", 9);
    expect(masteryUnitsBreakdownOf(run, "A1")).toEqual({ realities: 0, decorations: 0, clearance: 2, total: 2 });
    expect(masteryUnitsOf(run, "A2")).toBe(1);
  });

  it("sums all three sources, per Agent, and spends nothing", () => {
    const run = runWithUnits();
    expect(masteryUnitsBreakdownOf(run, "A1")).toEqual({ realities: 1, decorations: 1, clearance: 1, total: 3 });
    expect(masteryUnitsBreakdownOf(run, "A2")).toEqual({ realities: 1, decorations: 0, clearance: 0, total: 1 });
  });
});

describe("taking a Mastery Card", () => {
  it("is free between Encounters: no XP, no pool copy, no deck change, possession costs no capacity", () => {
    const run = aRun();
    expect(masteryUnitsOf(run, "A1")).toBe(0);
    const outcome = takeMasteryCard(run, "A1", GRAND_STRATEGY, NOW);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(possessedMasteryOf(outcome.run, "A1")).toEqual([GRAND_STRATEGY]);
    expect(possessedMasteryOf(outcome.run, "A2")).toEqual([]);
    expect(outcome.run.agents).toEqual(run.agents);
    expect(poolCopies(outcome.run.shared.assetPool)).toBe(640);
    expect(outcome.run.shared.rng).toBe(run.shared.rng);
    expect(outcome.run.history).toHaveLength(1);
    expect(outcome.run.history[0]).toMatchObject({
      n: 1,
      at: NOW,
      kind: "mastery-take",
      agent: "A1",
      detail: { cardId: GRAND_STRATEGY },
    });
    // The shared deck holds one copy each: Brainstorm's copy is gone from what remains for either Agent.
    expect(masteryDeckRemainingOf(outcome.run).map((entry) => String(entry.cardId))).not.toContain("16174");
    expect(masteryDeckRemainingOf(outcome.run)).toHaveLength(19);
  });

  it("removes the card for both Agents: the other Agent cannot take it, and neither can the taker twice", () => {
    const taken = takeMasteryCard(aRun(), "A1", BRAINSTORM, NOW);
    if (!taken.ok) throw new Error("unreachable");
    const byOther = takeMasteryCard(taken.run, "A2", BRAINSTORM, NOW);
    expect(codesOf(byOther)).toEqual(["possessed_by_other_agent"]);
    if (byOther.ok) return;
    expect(byOther.problems[0]!.message).toContain("Agent 1");
    expect(codesOf(takeMasteryCard(taken.run, "A1", BRAINSTORM, NOW))).toEqual(["already_possessed"]);
  });

  it("refuses a Milano mod and any card outside the Mastery deck", () => {
    expect(codesOf(takeMasteryCard(aRun(), "A1", ARMOR_PLATING, NOW))).toEqual(["not_a_mastery_card"]);
    expect(codesOf(takeMasteryCard(aRun(), "A1", cardId("01087"), NOW))).toEqual(["not_a_mastery_card"]);
  });

  it("waits until the Encounter is settled", () => {
    const launched = launchEncounter(aRun(), RHINO, NOW);
    if (!launched.ok) throw new Error("unreachable");
    expect(codesOf(takeMasteryCard(launched.run, "A1", BRAINSTORM, NOW))).toEqual(["attempt_in_progress"]);
    expect(codesOf(equipMasteryCard(launched.run, "A1", BRAINSTORM, NOW))).toEqual(["attempt_in_progress"]);
  });
});

describe("the loadout", () => {
  it("derives possession and loadout from the take/equip/unequip events alone", () => {
    let run = aRun();
    const at = (kind: RunEvent["kind"], card: CardId): EndeavorRun =>
      pushEvent(run, { at: NOW, kind, agent: "A1", result: "fabricated", detail: { cardId: card } });
    run = at("mastery-take", BRAINSTORM);
    run = at("mastery-equip", BRAINSTORM);
    run = at("mastery-take", CALCULATE);
    run = at("mastery-unequip", BRAINSTORM);
    run = at("mastery-equip", CALCULATE);
    expect(possessedMasteryOf(run, "A1")).toEqual([BRAINSTORM, CALCULATE]);
    expect(loadoutOf(run, "A1")).toEqual([CALCULATE]);
    expect(loadoutCostOf(run, "A1")).toBe(2);
    expect(possessedMasteryOf(run, "A2")).toEqual([]);
    expect(loadoutOf(run, "A2")).toEqual([]);
  });

  it("equips up to the Unit balance exactly, and refuses the card that would exceed it", () => {
    let run = runWithUnits(); // A1: 3 Units
    const takeAndEquip = (current: EndeavorRun, card: CardId) => {
      const taken = takeMasteryCard(current, "A1", card, NOW);
      if (!taken.ok) throw new Error(taken.problems.map((problem) => problem.message).join(" "));
      const equipped = equipMasteryCard(taken.run, "A1", card, NOW);
      if (!equipped.ok) throw new Error(equipped.problems.map((problem) => problem.message).join(" "));
      return equipped.run;
    };
    run = takeAndEquip(run, BRAINSTORM); // cost 1 of 3
    expect(loadoutOf(run, "A1")).toEqual([BRAINSTORM]);
    expect(loadoutCostOf(run, "A1")).toBe(1);
    // The stored deck is the cache of ordinary deck plus loadout: 40 + 1, while the owned Assets never moved.
    expect(countedCardsOf(agentOf(run, "A1").deck)).toBe(41);
    expect(agentOf(run, "A1").deckAssets).toHaveLength(25);
    expect(agentOf(run, "A1").generalAssets).toEqual([]);

    run = takeAndEquip(run, CALCULATE); // cost 2 more: exactly the 3 Units
    expect(loadoutCostOf(run, "A1")).toBe(3);

    const taken = takeMasteryCard(run, "A1", CLOSE_CALL, NOW);
    if (!taken.ok) throw new Error("unreachable");
    const refused = equipMasteryCard(taken.run, "A1", CLOSE_CALL, NOW);
    expect(codesOf(refused)).toEqual(["mastery_capacity_exceeded"]);
    if (refused.ok) return;
    expect(refused.problems[0]!.message).toContain("3 Mastery Units");
    expect(loadoutOf(taken.run, "A1")).toEqual([BRAINSTORM, CALCULATE]);

    // Swapping is free between Encounters: unequip both, then the cost-3 card fits alone.
    const drop1 = unequipMasteryCard(taken.run, "A1", BRAINSTORM, NOW);
    if (!drop1.ok) throw new Error("unreachable");
    const drop2 = unequipMasteryCard(drop1.run, "A1", CALCULATE, NOW);
    if (!drop2.ok) throw new Error("unreachable");
    expect(loadoutOf(drop2.run, "A1")).toEqual([]);
    expect(countedCardsOf(agentOf(drop2.run, "A1").deck)).toBe(40);
    const equipped = equipMasteryCard(drop2.run, "A1", CLOSE_CALL, NOW);
    expect(equipped.ok).toBe(true);
    if (!equipped.ok) return;
    expect(loadoutOf(equipped.run, "A1")).toEqual([CLOSE_CALL]);
    expect(loadoutCostOf(equipped.run, "A1")).toBe(3);
  });

  it("refuses to equip what this Agent does not possess, what the other Agent holds, and a second equip", () => {
    const run = runWithUnits();
    expect(codesOf(equipMasteryCard(run, "A1", BRAINSTORM, NOW))).toEqual(["not_possessed"]);

    const taken = takeMasteryCard(run, "A1", BRAINSTORM, NOW);
    if (!taken.ok) throw new Error("unreachable");
    expect(codesOf(equipMasteryCard(taken.run, "A2", BRAINSTORM, NOW))).toEqual(["possessed_by_other_agent"]);

    const equipped = equipMasteryCard(taken.run, "A1", BRAINSTORM, NOW);
    if (!equipped.ok) throw new Error("unreachable");
    expect(codesOf(equipMasteryCard(equipped.run, "A1", BRAINSTORM, NOW))).toEqual(["already_equipped"]);
    expect(codesOf(equipMasteryCard(equipped.run, "A1", ARMOR_PLATING, NOW))).toEqual(["not_a_mastery_card"]);
  });

  it("gates A2 by A2's own Units, not A1's", () => {
    const run = runWithUnits(); // A2 has only the Reality Unit
    const taken = takeMasteryCard(run, "A2", WING_IT, NOW); // cost 2
    if (!taken.ok) throw new Error("unreachable");
    expect(codesOf(equipMasteryCard(taken.run, "A2", WING_IT, NOW))).toEqual(["mastery_capacity_exceeded"]);
    const brainstorm = takeMasteryCard(taken.run, "A2", BRAINSTORM, NOW); // cost 1: exactly A2's Unit
    if (!brainstorm.ok) throw new Error("unreachable");
    expect(equipMasteryCard(brainstorm.run, "A2", BRAINSTORM, NOW).ok).toBe(true);
  });

  it("refuses to unequip a card that is not in the loadout", () => {
    expect(codesOf(unequipMasteryCard(runWithUnits(), "A1", BRAINSTORM, NOW))).toEqual(["not_equipped"]);
  });

  it("refuses to equip over the 50-card ceiling and writes nothing; equipping to exactly 50 succeeds", () => {
    const atCeiling = equipSpareBasics(runWithUnits(), 10);
    expect(countedCardsOf(agentOf(atCeiling, "A1").deck)).toBe(50);
    const taken = takeMasteryCard(atCeiling, "A1", BRAINSTORM, NOW);
    if (!taken.ok) throw new Error("unreachable");
    const refused = equipMasteryCard(taken.run, "A1", BRAINSTORM, NOW);
    expect(codesOf(refused)).toEqual(["deck_too_large"]);
    expect("run" in refused).toBe(false);
    expect(loadoutOf(taken.run, "A1")).toEqual([]);
    expect(countedCardsOf(agentOf(taken.run, "A1").deck)).toBe(50);

    const justBelow = equipSpareBasics(runWithUnits(), 9);
    const takenBelow = takeMasteryCard(justBelow, "A1", BRAINSTORM, NOW);
    if (!takenBelow.ok) throw new Error("unreachable");
    const equipped = equipMasteryCard(takenBelow.run, "A1", BRAINSTORM, NOW);
    expect(equipped.ok).toBe(true);
    if (!equipped.ok) return;
    expect(countedCardsOf(agentOf(equipped.run, "A1").deck)).toBe(50);
    expect(loadoutOf(equipped.run, "A1")).toEqual([BRAINSTORM]);
  });

  it("speaks capacity before deck size when both would refuse the equip", () => {
    // One Unit (Clearance rank 09), spent on Brainstorm with the deck at the ceiling: equipping Calculate
    // (cost 2) breaks the Units and the 50-card ceiling alike — the capacity refusal is the one reported.
    let run = equipSpareBasics(withClearanceUnit(aRun(), "A1", "commander", 9), 9);
    const taken = takeMasteryCard(run, "A1", BRAINSTORM, NOW);
    if (!taken.ok) throw new Error("unreachable");
    const equipped = equipMasteryCard(taken.run, "A1", BRAINSTORM, NOW);
    if (!equipped.ok) throw new Error("unreachable");
    run = equipped.run;
    expect(countedCardsOf(agentOf(run, "A1").deck)).toBe(50);

    const second = takeMasteryCard(run, "A1", CALCULATE, NOW);
    if (!second.ok) throw new Error("unreachable");
    expect(codesOf(equipMasteryCard(second.run, "A1", CALCULATE, NOW))).toEqual(["mastery_capacity_exceeded"]);
  });

  it("refuses to unequip below the 40-card floor, and unequips freely above it", () => {
    let run = runWithUnits();
    const taken = takeMasteryCard(run, "A1", BRAINSTORM, NOW);
    if (!taken.ok) throw new Error("unreachable");
    const equipped = equipMasteryCard(taken.run, "A1", BRAINSTORM, NOW);
    if (!equipped.ok) throw new Error("unreachable");
    run = equipped.run;

    // Cut an ordinary package card: 39 ordinary + Brainstorm = the 40-card floor, loadout still equipped.
    const pack = agentOf(run, "A1").deckAssets.find((asset) => asset.source === "package")!;
    const trimmed = unequipAsset(run, "A1", pack, NOW);
    expect(trimmed.ok).toBe(true);
    if (!trimmed.ok) return;
    expect(countedCardsOf(agentOf(trimmed.run, "A1").deck)).toBe(40);

    const refused = unequipMasteryCard(trimmed.run, "A1", BRAINSTORM, NOW);
    expect(codesOf(refused)).toEqual(["deck_too_small"]);
    expect("run" in refused).toBe(false);
    expect(loadoutOf(trimmed.run, "A1")).toEqual([BRAINSTORM]);

    // One ordinary card back in, and the card leaves the loadout freely.
    const restored = equipSpareBasics(trimmed.run, 1);
    expect(countedCardsOf(agentOf(restored, "A1").deck)).toBe(41);
    const dropped = unequipMasteryCard(restored, "A1", BRAINSTORM, NOW);
    expect(dropped.ok).toBe(true);
    if (!dropped.ok) return;
    expect(loadoutOf(dropped.run, "A1")).toEqual([]);
    expect(countedCardsOf(agentOf(dropped.run, "A1").deck)).toBe(40);
  });

  it("keeps the equipped cards in the stored deck cache across an ordinary equip", () => {
    let run = runWithUnits();
    const taken = takeMasteryCard(run, "A1", BRAINSTORM, NOW);
    if (!taken.ok) throw new Error("unreachable");
    const equipped = equipMasteryCard(taken.run, "A1", BRAINSTORM, NOW);
    if (!equipped.ok) throw new Error("unreachable");
    run = equipSpareBasics(equipped.run, 1);
    const deck = agentOf(run, "A1").deck;
    expect(deck.cards.find((line) => String(line.cardId) === "16150")?.quantity).toBe(1);
    expect(countedCardsOf(deck)).toBe(42); // 40 ordinary + 1 Mastery + 1 ordinary equip
  });
});

describe("Mastery at launch", () => {
  it("seats the equipped cards counted toward 40–50, granted as campaign copies", () => {
    let run = runWithUnits();
    for (const card of [BRAINSTORM, CALCULATE]) {
      const taken = takeMasteryCard(run, "A1", card, NOW);
      if (!taken.ok) throw new Error("unreachable");
      const equipped = equipMasteryCard(taken.run, "A1", card, NOW);
      if (!equipped.ok) throw new Error("unreachable");
      run = equipped.run;
    }
    expect(launchCheck(run, RHINO)).toEqual({ ok: true });
    const launched = launchEncounter(run, RHINO, NOW);
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    const seat = launched.plan.seats[0]!;
    expect(seat.deck.filter((id) => String(id) === "16150")).toHaveLength(1);
    expect(seat.deck.filter((id) => String(id) === "16154")).toHaveLength(1);
    expect(countedCardsOf(launched.run.agents[0].deck)).toBe(42);
    expect(seat.grantedCardIds.map(String)).toEqual(expect.arrayContaining(["16150", "16154"]));
    expect(seat.grantDeckSizes).toEqual(
      expect.arrayContaining([
        { cardId: BRAINSTORM, deckSize: "counted" },
        { cardId: CALCULATE, deckSize: "counted" },
      ]),
    );
    expect(launched.plan.campaign.seats[0]!.grantedCardIds.map(String)).toEqual(
      expect.arrayContaining(["16150", "16154"]),
    );
  });

  it("never double-counts on the next rebuild: the loadout, not the stored deck, is the source", () => {
    let run = runWithUnits();
    for (const card of [BRAINSTORM, CALCULATE]) {
      const taken = takeMasteryCard(run, "A1", card, NOW);
      if (!taken.ok) throw new Error("unreachable");
      const equipped = equipMasteryCard(taken.run, "A1", card, NOW);
      if (!equipped.ok) throw new Error("unreachable");
      run = equipped.run;
    }
    const first = launchEncounter(run, RHINO, NOW);
    if (!first.ok) throw new Error("unreachable");
    expect(first.plan.seats[0]!.deck.filter((id) => String(id) === "16150")).toHaveLength(1);

    const second = launchEncounter(first.run, RHINO, NOW);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.plan.seats[0]!.deck.filter((id) => String(id) === "16150")).toHaveLength(1);
    expect(second.plan.seats[0]!.deck.filter((id) => String(id) === "16154")).toHaveLength(1);
    expect(countedCardsOf(second.run.agents[0].deck)).toBe(42);

    const rebuilt = deployedAgentOf(
      first.run.agents[0],
      first.run.agents[0].identityCardId,
      loadoutOf(first.run, "A1"),
    );
    expect(countedCardsOf(rebuilt.deck)).toBe(42);
    expect(rebuilt.deck.cards.find((line) => String(line.cardId) === "16150")?.quantity).toBe(1);
  });

  it("cannot omit the loadout into a legal mistake: the deployed 51 refuses where the bare 50 passes", () => {
    // 49 ordinary cards plus Brainstorm equipped is a legal stored 50 under Black Widow. Deployed under
    // Valkyrie's 16-card identity set, the loadout every public builder must now name rules the seat to 51;
    // stating an empty loadout explicitly is the legal bare 50. Omitting the argument no longer compiles.
    let run = equipSpareBasics(runWithUnits(), 9);
    const taken = takeMasteryCard(run, "A1", BRAINSTORM, NOW);
    if (!taken.ok) throw new Error("unreachable");
    const equipped = equipMasteryCard(taken.run, "A1", BRAINSTORM, NOW);
    if (!equipped.ok) throw new Error("unreachable");
    run = withRecruit(equipped.run, VALKYRIE);
    const agent = agentOf(run, "A1");
    const loadout = loadoutOf(run, "A1");
    expect(loadout).toEqual([BRAINSTORM]);

    const withLoadout = deployedAgentOf(agent, VALKYRIE, loadout);
    expect(countedCardsOf(withLoadout.deck)).toBe(51);
    const judged = validateRunDeck(withLoadout, loadout);
    expect(judged.ok).toBe(false);
    if (!judged.ok) expect(judged.problems.map((problem) => problem.code)).toContain("deck_too_large");

    const bare = deployedAgentOf(agent, VALKYRIE, []);
    expect(countedCardsOf(bare.deck)).toBe(50);
    expect(validateRunDeck(bare, [])).toEqual({ ok: true });
  });

  it("belongs to the Agent, not the hero: it deploys with a 16-card identity set, counted", () => {
    let run = runWithUnits();
    const taken = takeMasteryCard(run, "A1", BRAINSTORM, NOW);
    if (!taken.ok) throw new Error("unreachable");
    const equipped = equipMasteryCard(taken.run, "A1", BRAINSTORM, NOW);
    if (!equipped.ok) throw new Error("unreachable");
    run = withRecruit(equipped.run, VALKYRIE);
    expect(signatureCardsOf(VALKYRIE).reduce((total, entry) => total + entry.quantity, 0)).toBe(16);

    const launched = launchEncounter(run, { ...RHINO, heroCardIds: [VALKYRIE, run.agents[1].identityCardId] }, NOW);
    expect(launched.ok).toBe(true);
    if (!launched.ok) return;
    expect(launched.plan.seats[0]!.identityCardId).toBe(VALKYRIE);
    expect(launched.plan.seats[0]!.deck.filter((id) => String(id) === "16150")).toHaveLength(1);
    expect(countedCardsOf(launched.run.agents[0].deck)).toBe(42); // 16 identity + 25 package + 1 Mastery
  });

  it("discriminates on the hero swap: 49 ordinary + Mastery fits the 15-card hero at 50 and refuses the 16-card one at 51", () => {
    let run = equipSpareBasics(runWithUnits(), 9);
    const taken = takeMasteryCard(run, "A1", BRAINSTORM, NOW);
    if (!taken.ok) throw new Error("unreachable");
    const equipped = equipMasteryCard(taken.run, "A1", BRAINSTORM, NOW);
    if (!equipped.ok) throw new Error("unreachable");
    run = withRecruit(equipped.run, VALKYRIE);

    expect(launchCheck(run, RHINO)).toEqual({ ok: true }); // 49 + 1 at exactly the ceiling
    const check = launchCheck(run, { ...RHINO, heroCardIds: [VALKYRIE, run.agents[1].identityCardId] });
    expect(check.ok).toBe(false);
    if (check.ok) return;
    expect(check.problems[0]).toMatchObject({ code: "deck_illegal" });
    expect(check.problems[0]!.message).toContain("51 counted cards");
  });

  it("deploys in a later Reality unchanged: the loadout follows the Agent across Realities", () => {
    let run = runWithUnits();
    const taken = takeMasteryCard(run, "A1", BRAINSTORM, NOW);
    if (!taken.ok) throw new Error("unreachable");
    const equipped = equipMasteryCard(taken.run, "A1", BRAINSTORM, NOW);
    if (!equipped.ok) throw new Error("unreachable");
    run = withHeroInReality2(equipped.run);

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
    expect(launched.plan.seats[0]!.deck.filter((id) => String(id) === "16150")).toHaveLength(1);
  });
});

describe("Mastery under Trade's every-hero judging", () => {
  it("refuses the Aspect swap the Mastery Card makes illegal under a recruited hero, and allows it without", () => {
    // A1 at 49 ordinary cards with Valkyrie (16) recruited: every hero deploys legally — until Brainstorm is
    // equipped with it, when Valkyrie's seat runs to 51. A2 holds a learned Aspect for the swap to move.
    let run = equipSpareBasics(aRun(), 9);
    run = withRecruit(run, VALKYRIE);
    run = withAgent(run, "A2", {
      ...agentOf(run, "A2"),
      unlockedAspects: [...agentOf(run, "A2").unlockedAspects, "justice"],
    });
    expect(swapAspectsCheck(run).ok).toBe(true);

    run = withClearanceUnit(run, "A1", "commander", 9);
    const taken = takeMasteryCard(run, "A1", BRAINSTORM, NOW);
    if (!taken.ok) throw new Error("unreachable");
    const equipped = equipMasteryCard(taken.run, "A1", BRAINSTORM, NOW);
    if (!equipped.ok) throw new Error("unreachable");

    const check = swapAspectsCheck(equipped.run);
    expect(check.ok).toBe(false);
    if (check.ok) return;
    expect(check.problems.every((problem) => problem.code === "deck_illegal")).toBe(true);
    expect(check.problems.map((problem) => problem.message).join(" ")).toContain("51 counted cards");

    const dropped = unequipMasteryCard(equipped.run, "A1", BRAINSTORM, NOW);
    if (!dropped.ok) throw new Error("unreachable");
    expect(swapAspectsCheck(dropped.run).ok).toBe(true);
  });
});
