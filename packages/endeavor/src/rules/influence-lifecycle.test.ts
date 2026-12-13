import { describe, expect, it } from "vitest";
import { cardId, type CardId } from "@mc/content";
import {
  MemoryEndeavorStorage,
  chooseInfluence,
  commitSettlement,
  heroDecksByTier,
  markedSlotsOf,
  nameDropAspect,
  openBucketOf,
  openDrop,
  performDebrief,
  progressOf,
  recruitHero,
  returnUnchosen,
  settleEncounter,
  suitUp,
  takeDropCard,
  undoLatestSettlement,
  type Candidate,
  type EndeavorRun,
  type InfluenceAward,
  type InfluenceTier,
  type SettlementDetail,
} from "../index.js";

/**
 * Ticket 08's headless lifecycle: three Tier-C wins, the forced reveal and the two-option path, the three Debriefs a win
 * owes (07), the recruit of a Tier-B hero for both Agents, the unchosen candidates' return, Hero Lock, persistence and
 * deterministic replay, then a farming run and a loss. The Encounter is never played: 06/07's synthetic launch path is
 * the precedent, and the settlement is the seam under test.
 */

const NOW = "2026-12-09T10:00:00.000Z";
const WIN = { result: "win" as const, reason: "villainDefeated" };

function baseRun(): EndeavorRun {
  const built = suitUp({
    agents: [
      { hero: cardId("08001a"), aspect: "aggression" }, // Black Widow
      { hero: cardId("10001a"), aspect: "protection" }, // Hulk
    ],
    seed: 4242,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!built.ok) throw new Error(built.problems.join(" "));
  return built.run;
}

/** The synthetic launch: the run is waiting on one Encounter at a Reality × DZ. */
function waitingAt(run: EndeavorRun, reality: number, dz: number): EndeavorRun {
  return {
    ...run,
    activeAttempt: {
      nodeId: `${run.id}/R-${String(reality).padStart(2, "0")}/DZ-${dz}/1`,
      reality,
      dz,
      attempt: 1,
      scenarioId: "breakout",
      difficulty: "standard",
      modularSetIds: [],
      rewardModularSetIds: [],
      seed: 7,
      launchedAt: NOW,
    },
  };
}

const candidateOf = (identityCardId: string, tier: InfluenceTier): Candidate => ({
  identityCardId: cardId(identityCardId),
  tier,
  revealedBy: "A1",
  settlement: null,
  source: { reality: 1, tier: "C", slot: 1 },
});

/**
 * Fabricates a run where `locked` heroes already sit in document cells (so a reset can never bring them back),
 * dealt across both documents in order. The cell at `except` is left as Suit-Up left it, for a later recruit.
 */
function withLockedHeroes(
  run: EndeavorRun,
  locked: readonly CardId[],
  except?: { readonly reality: 1 | 2 | 3 | 4 | 5 | 6; readonly tier: InfluenceTier },
): EndeavorRun {
  let next = 0;
  const agents = run.agents.map((seated) => {
    let heroDocument = seated.heroDocument;
    for (const reality of [1, 2, 3, 4, 5, 6] as const) {
      for (const tier of ["C", "B", "A", "S"] as const) {
        if (except && reality === except.reality && tier === except.tier) continue;
        const hero = locked[next++];
        if (hero) {
          heroDocument = {
            ...heroDocument,
            [reality]: { ...heroDocument[reality], [tier]: { recruit: hero } },
          };
        }
      }
    }
    return { ...seated, heroDocument };
  });
  return { ...run, agents: agents as unknown as EndeavorRun["agents"] };
}

/** Appends a fabricated standing DZ-`dz` win in Reality 01 (only the fields the slot derivation reads). */
function withFabricatedWin(run: EndeavorRun, dz: number): EndeavorRun {
  const detail = { outcome: "win", reality: 1, dz } as unknown as SettlementDetail;
  return {
    ...run,
    history: [
      ...run.history,
      { n: run.history.length + 1, at: NOW, kind: "settle", agent: "shared", result: "synthetic", detail },
    ],
  };
}

/** Resolves every drop a draft holds, in order, picking the first card of each open bucket. */
function resolveEveryDrop(run: EndeavorRun): EndeavorRun {
  let current = run;
  for (;;) {
    const next = current.pendingSettlement?.drops.find((drop) => drop.state !== "resolved");
    if (!next) return current;
    if (next.state === "aspect") {
      const named = nameDropAspect(current, next.n, "basic");
      if (!named.ok) throw new Error(named.problems.map((problem) => problem.message).join(" "));
      current = named.run;
    }
    const opened = openDrop(current, next.n);
    if (!opened.ok) throw new Error(opened.problems.map((problem) => problem.message).join(" "));
    current = opened.run;
    const drop = current.pendingSettlement?.drops.find((candidate) => candidate.n === next.n);
    if (drop?.state === "card") {
      const bucket = openBucketOf(current, next.n);
      if (!bucket) throw new Error(`drop ${next.n} advertises a card but has no bucket`);
      const taken = takeDropCard(current, next.n, bucket.entries[0]!.cardId);
      if (!taken.ok) throw new Error(taken.problems.map((problem) => problem.message).join(" "));
      current = taken.run;
    }
  }
}

/**
 * Plays one synthetic Encounter: settle it, answer every influence award with `choices` (which may be empty for a forced
 * reveal), resolve every drop (including an influence loot's appended one), commit and perform the owed Debrief.
 */
function playWin(
  run: EndeavorRun,
  dz: number,
  choices: Partial<Record<"A1" | "A2", "reveal" | "loot">> = {},
): EndeavorRun {
  const waiting = waitingAt(run, 1, dz);
  const settled = settleEncounter(
    waiting,
    {
      nodeId: waiting.activeAttempt!.nodeId,
      outcome: WIN,
      minionsDefeated: { A1: [], A2: [] },
      sideSchemesDefeated: 0,
    },
    NOW,
  );
  if (settled.kind !== "draft") throw new Error(`expected a win draft, got ${settled.kind}`);
  let current = settled.run;
  for (const agent of ["A1", "A2"] as const) {
    const award = current.pendingSettlement?.influence.find((candidate) => candidate.agent === agent);
    const choice = choices[agent];
    if (!award || choice === undefined) continue;
    const chosen = chooseInfluence(current, agent, choice);
    if (!chosen.ok) throw new Error(chosen.problems.map((problem) => problem.message).join(" "));
    current = chosen.run;
  }
  current = resolveEveryDrop(current);
  const committed = commitSettlement(current, NOW);
  if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
  if (!committed.committed) throw new Error("the win did not commit");
  const debriefed = performDebrief(committed.run, true);
  if (!debriefed.ok) throw new Error(debriefed.problems.map((problem) => problem.message).join(" "));
  return debriefed.run;
}

describe("H.E.R.O. lifecycle", () => {
  it("walks three Tier-C wins to a Tier-B recruit for both Agents", async () => {
    const start = baseRun();
    // Suit-Up: the two starting heroes fill R-01/C and leave the shared influence decks (one per hero deck).
    expect(start.agents.map((agent) => agent.heroDocument[1].C.recruit)).toEqual([cardId("08001a"), cardId("10001a")]);
    expect([start.shared.influenceDeck.byTier.C.length, start.shared.influenceDeck.byTier.B.length]).toEqual([12, 25]);
    expect(start.shared.influenceDeck.byTier.A).toHaveLength(17);
    expect(start.shared.influenceDeck.byTier.S).toHaveLength(15);
    expect(start.shared.influenceDeck.byTier.B).not.toContain(cardId("08001a"));

    // Win DZ-1: no Tier-B candidate exists yet, so both awards are forced reveals (two weighted draws, two candidates).
    const first = playWin(start, 1);
    let revealRolls = first.shared.rolls.filter((roll) => roll.purpose.startsWith("influence:reveal:"));
    expect(revealRolls).toHaveLength(2);
    expect(first.shared.candidates).toHaveLength(2);
    expect(first.shared.candidates.every((candidate) => candidate.tier === "B")).toBe(true);
    expect(first.shared.candidates.map((candidate) => candidate.revealedBy)).toEqual(["A1", "A2"]);
    expect(markedSlotsOf(first, 1, "C")).toEqual([true, false, false]);

    // Win DZ-2: a Tier-B candidate now exists, so both options are offered. Agent 1 reveals, Agent 2 takes the L-2 drop.
    const second = playWin(first, 2, { A1: "reveal", A2: "loot" });
    expect(second.shared.candidates).toHaveLength(3);
    const influenceDrops = second.history.flatMap((event) =>
      event.kind === "settle" ? ((event.detail as { influence?: readonly InfluenceAward[] }).influence ?? []) : [],
    );
    // The DZ-2 settlement recorded Agent 1's reveal and Agent 2's loot against the same checkbox.
    expect(influenceDrops.filter((award) => award.tier === "C" && award.slot === 2)).toHaveLength(2);
    expect(markedSlotsOf(second, 1, "C")).toEqual([true, true, false]);
    // Agent 2's loot appended a seventh drop to the draft, sourced from the influence award.
    expect(second.agents[1].generalAssets.length).toBeGreaterThan(first.agents[1].generalAssets.length);

    // Win DZ-3: both take the L-2 drop; all three boxes are marked for both Agents.
    const third = playWin(second, 3, { A1: "loot", A2: "loot" });
    expect(markedSlotsOf(third, 1, "C")).toEqual([true, true, true]);
    expect(markedSlotsOf(third, 1, "B")).toEqual([false, false, false]);
    for (const agent of third.agents) expect(agent.heroDocument[1].B.recruit).toBeNull();
    expect(progressOf(third, "A1")).toEqual({ reality: 1, tier: "C", step: "recruit" });

    // Recruit: each Agent takes one eligible Tier-B candidate into R-01/B.
    const pool = third.shared.candidates.map((candidate) => candidate.identityCardId);
    expect(pool).toHaveLength(3);
    const [firstPick, secondPick] = pool as [CardId, CardId];
    const agentOne = recruitHero(
      third,
      { agent: "A1", reality: 1, completedTier: "C", identityCardId: firstPick },
      NOW,
    );
    if (!agentOne.ok) throw new Error(agentOne.problems.map((problem) => problem.message).join(" "));
    // Agent 1's recruit must not delete Agent 2's options: the pool is still shared until both have recruited.
    expect(agentOne.value.shared.candidates).toHaveLength(2);
    const agentTwo = recruitHero(
      agentOne.value,
      { agent: "A2", reality: 1, completedTier: "C", identityCardId: secondPick },
      NOW,
    );
    if (!agentTwo.ok) throw new Error(agentTwo.problems.map((problem) => problem.message).join(" "));
    expect(agentTwo.value.agents[0].heroDocument[1].B.recruit).toBe(firstPick);
    expect(agentTwo.value.agents[1].heroDocument[1].B.recruit).toBe(secondPick);
    // The unchosen candidate returns to its own tier's deck.
    const returned = returnUnchosen(agentTwo.value, 1, "C", NOW);
    expect(returned.shared.candidates).toHaveLength(0);
    const returnedRoll = returned.history.at(-1);
    expect(returnedRoll?.kind).toBe("influence-return");
    expect(returnedRoll && "identityCardIds" in returnedRoll.detail).toBe(true);
    expect(returned.shared.influenceDeck.byTier.B).toContain(pool[2]);
    // Hero Lock: both recruits are locked to Reality 01.
    expect(returned.agents[1].heroDocument[1].B.recruit).toBe(secondPick);

    // Persistence: the stored record reloads with the same document, pool, deck and history.
    const storage = new MemoryEndeavorStorage();
    const created = await storage.create(third);
    if (!created.ok) throw new Error("the run could not be created");
    const loaded = await storage.load(third.id);
    expect(loaded?.agents.map((agent) => agent.heroDocument)).toEqual(third.agents.map((agent) => agent.heroDocument));
    expect(loaded?.shared.candidates).toEqual(third.shared.candidates);
    expect(loaded?.shared.influenceDeck).toEqual(third.shared.influenceDeck);
    expect(loaded?.history).toEqual(third.history);
  });

  it("refuses the commit while an influence choice is still unanswered", () => {
    const first = playWin(baseRun(), 1);
    const waiting = waitingAt(first, 1, 2);
    const settled = settleEncounter(
      waiting,
      {
        nodeId: waiting.activeAttempt!.nodeId,
        outcome: WIN,
        minionsDefeated: { A1: [], A2: [] },
        sideSchemesDefeated: 0,
      },
      NOW,
    );
    if (settled.kind !== "draft") throw new Error("expected a draft");
    expect(settled.draft.influence.map((award) => award.options)).toEqual([
      ["reveal", "loot"],
      ["reveal", "loot"],
    ]);
    const refused = commitSettlement(resolveEveryDrop(settled.run), NOW);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems[0]?.code).toBe("influence_pending");
  });

  it("undoes a reveal exactly, putting the hero back in its deck and unmarking the box", () => {
    const first = playWin(baseRun(), 1);
    const candidate = first.shared.candidates[0]!;
    const deckBefore = baseRun().shared.influenceDeck.byTier.B;
    const undone = undoLatestSettlement(first, NOW);
    if (!undone.ok) throw new Error(undone.problems.map((problem) => problem.message).join(" "));
    expect(undone.run.shared.candidates).toHaveLength(0);
    expect(undone.run.shared.influenceDeck.byTier.B).toHaveLength(deckBefore.length);
    expect(undone.run.shared.influenceDeck.byTier.B).toContain(candidate.identityCardId);
    expect(markedSlotsOf(undone.run, 1, "C")).toEqual([false, false, false]);
    expect(undone.run.agents[0].heroDocument[1].B.recruit).toBeNull();
  });

  it("is deterministic: the same seed and choices produce the same roll log and candidate order", () => {
    const once = playWin(playWin(baseRun(), 1), 2, { A1: "reveal", A2: "loot" });
    const twice = playWin(playWin(baseRun(), 1), 2, { A1: "reveal", A2: "loot" });
    expect(twice.shared.rolls).toEqual(once.shared.rolls);
    expect(twice.shared.candidates).toEqual(once.shared.candidates);
    expect(twice.shared.influenceDeck).toEqual(once.shared.influenceDeck);
  });

  it("marks nothing on a farming run or a loss, and draws nothing for it", () => {
    const full = playWin(playWin(playWin(baseRun(), 1), 2, { A1: "reveal", A2: "loot" }), 3, {
      A1: "loot",
      A2: "loot",
    });
    const beforeRolls = full.shared.rolls.length;
    const farmed = playWin(full, 1);
    expect(markedSlotsOf(farmed, 1, "C")).toEqual([true, true, true]);
    // The farm win is the second DZ-1 win: it completes Any 2 DZ-1, paid right behind its settle event (ticket 21).
    expect(farmed.history.at(-1)).toMatchObject({ kind: "achievement", detail: { lineId: "standard-any-2-dz-1" } });
    const farmSettle = farmed.history.filter((event) => event.kind === "settle").at(-1);
    if (!farmSettle || !("influence" in farmSettle.detail)) throw new Error("no farming settlement");
    expect(farmSettle.detail.influence).toEqual([]);
    // Six row drops and their Aspect Rolls only; the farming run drew no influence roll.
    const newRolls = farmed.shared.rolls.slice(beforeRolls);
    expect(newRolls.filter((roll) => roll.purpose.startsWith("influence:"))).toHaveLength(0);
    expect(newRolls.filter((roll) => roll.purpose.startsWith("loot:reward:"))).toHaveLength(6);

    // A loss marks nothing and pays no award; its Debrief may be skipped.
    const lossSettled = settleEncounter(
      waitingAt(farmed, 1, 1),
      {
        nodeId: waitingAt(farmed, 1, 1).activeAttempt!.nodeId,
        outcome: { result: "loss", reason: "mainSchemeCompleted" },
        minionsDefeated: { A1: [], A2: [] },
        sideSchemesDefeated: 0,
      },
      NOW,
    );
    if (lossSettled.kind !== "draft") throw new Error("expected a loss draft");
    expect(lossSettled.draft.influence).toEqual([]);
    const committedLoss = commitSettlement(resolveEveryDrop(lossSettled.run), NOW);
    if (!committedLoss.ok) throw new Error(committedLoss.problems.map((problem) => problem.message).join(" "));
    const skipped = performDebrief(committedLoss.run, false);
    expect(skipped.ok).toBe(true);
    expect(markedSlotsOf(committedLoss.run, 1, "C")).toEqual([true, true, true]);
  });

  it("resets for the second Agent when the first reveal empties the tier deck mid-settlement", () => {
    // Every Tier-B hero but three is already documented; the deck holds only Ms. Marvel (05001a), and the pool holds
    // one Tier-A candidate. Both awards are forced reveals at computation time, so Agent 1 takes the deck's last hero
    // and Agent 2's draw must reset rather than refuse the settlement.
    const rebuiltPair = ["01001a", "19001a"];
    const locked = heroDecksByTier().B.filter((hero) => ![...rebuiltPair, "05001a"].includes(String(hero)));
    let run = withLockedHeroes(baseRun(), locked);
    run = {
      ...run,
      shared: {
        ...run.shared,
        influenceDeck: { byTier: { ...run.shared.influenceDeck.byTier, B: [cardId("05001a")] } },
        candidates: [candidateOf("18001a", "A")],
      },
    };
    const waiting = waitingAt(run, 1, 1);
    const settled = settleEncounter(
      waiting,
      {
        nodeId: waiting.activeAttempt!.nodeId,
        outcome: WIN,
        minionsDefeated: { A1: [], A2: [] },
        sideSchemesDefeated: 0,
      },
      NOW,
    );
    if (settled.kind !== "draft") throw new Error(`expected a win draft, got ${settled.kind}`);
    expect(settled.draft.influence.map((award) => award.options)).toEqual([["reveal"], ["reveal"]]);
    const [firstAward, secondAward] = settled.draft.influence;
    const firstResolution = firstAward?.resolution;
    const secondResolution = secondAward?.resolution;
    if (firstResolution?.kind !== "reveal" || secondResolution?.kind !== "reveal") throw new Error("expected reveals");
    expect(firstResolution.identityCardId).toBe(cardId("05001a"));
    expect(rebuiltPair).toContain(String(secondResolution.identityCardId));

    // The reset was drawn inside the draft: two shuffle draws for the two rebuildable heroes, each naming the
    // rebuilt size, and the Tier-A candidate never moved.
    const resetRolls = settled.run.shared.rolls.filter((roll) => roll.purpose === "influence:reset:B");
    expect(resetRolls).toHaveLength(2);
    expect(resetRolls.every((roll) => roll.result === "Tier B influence deck reset: rebuilt 2 heroes")).toBe(true);
    expect(settled.run.shared.candidates.map((candidate) => String(candidate.identityCardId))).toEqual(["18001a"]);
    const deckAfterDraft = settled.run.shared.influenceDeck.byTier.B;
    expect(deckAfterDraft).toHaveLength(1);
    expect(rebuiltPair).toContain(String(deckAfterDraft[0]));
    expect(deckAfterDraft[0]).not.toBe(secondResolution.identityCardId);

    const committed = commitSettlement(resolveEveryDrop(settled.run), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    // The Tier-A candidate survives; both reveals join the pool once, Agent 1's then Agent 2's.
    expect(committed.run.shared.candidates.map((candidate) => String(candidate.identityCardId))).toEqual([
      "18001a",
      "05001a",
      String(secondResolution.identityCardId),
    ]);
    expect(committed.run.shared.influenceDeck.byTier.B).toEqual(deckAfterDraft);
    expect(markedSlotsOf(committed.run, 1, "C")).toEqual([true, false, false]);
  });

  it("returns pooled tier candidates to the deck at the reset draw, exactly once across the commit", () => {
    // The Tier-C cell is one win from complete (two fabricated wins stand in the log). The Tier-B deck is empty and
    // two Tier-B heroes sit collected in the pool; every other Tier-B hero is documented. The reset must rebuild
    // exactly the three undocumented Tier-B heroes, taking the pooled two back out of the pool.
    const trio = ["01001a", "19001a", "05001a"];
    const locked = heroDecksByTier().B.filter((hero) => !trio.includes(String(hero)));
    let run = withLockedHeroes(baseRun(), locked, { reality: 1, tier: "B" });
    run = withFabricatedWin(withFabricatedWin(run, 1), 2);
    run = {
      ...run,
      shared: {
        ...run.shared,
        influenceDeck: { byTier: { ...run.shared.influenceDeck.byTier, B: [] } },
        candidates: [candidateOf("01001a", "B"), candidateOf("19001a", "B"), candidateOf("18001a", "A")],
      },
    };
    const waiting = waitingAt(run, 1, 3);
    const settled = settleEncounter(
      waiting,
      {
        nodeId: waiting.activeAttempt!.nodeId,
        outcome: WIN,
        minionsDefeated: { A1: [], A2: [] },
        sideSchemesDefeated: 0,
      },
      NOW,
    );
    if (settled.kind !== "draft") throw new Error(`expected a win draft, got ${settled.kind}`);
    expect(settled.draft.influence.map((award) => award.options)).toEqual([
      ["reveal", "loot"],
      ["reveal", "loot"],
    ]);
    // Nothing has been rebuilt yet: the reset waits for a reveal to draw, inside the draft.
    expect(settled.run.shared.influenceDeck.byTier.B).toHaveLength(0);
    expect(settled.run.shared.candidates.map((candidate) => String(candidate.identityCardId))).toEqual([
      "01001a",
      "19001a",
      "18001a",
    ]);

    let current = settled.run;
    const firstChoice = chooseInfluence(current, "A1", "reveal");
    if (!firstChoice.ok) throw new Error(firstChoice.problems.map((problem) => problem.message).join(" "));
    current = firstChoice.run;
    const resetRolls = current.shared.rolls.filter((roll) => roll.purpose === "influence:reset:B");
    expect(resetRolls).toHaveLength(3);
    expect(resetRolls.every((roll) => roll.result === "Tier B influence deck reset: rebuilt 3 heroes")).toBe(true);
    // The pooled Tier-B candidates have left the pool (the Tier-A candidate stays); three rebuilt minus one drawn.
    expect(current.shared.candidates.map((candidate) => String(candidate.identityCardId))).toEqual(["18001a"]);
    expect(current.shared.influenceDeck.byTier.B).toHaveLength(2);
    const firstAward = current.pendingSettlement?.influence.find((award) => award.agent === "A1");
    const secondChoice = chooseInfluence(current, "A2", "reveal");
    if (!secondChoice.ok) throw new Error(secondChoice.problems.map((problem) => problem.message).join(" "));
    current = secondChoice.run;
    // The deck was rebuilt once: Agent 2 draws from what Agent 1's reset left, with no second reset.
    expect(current.shared.rolls.filter((roll) => roll.purpose === "influence:reset:B")).toHaveLength(3);
    expect(current.shared.influenceDeck.byTier.B).toHaveLength(1);
    const secondAward = current.pendingSettlement?.influence.find((award) => award.agent === "A2");
    const firstResolution = firstAward?.resolution;
    const secondResolution = secondAward?.resolution;
    if (firstResolution?.kind !== "reveal" || secondResolution?.kind !== "reveal") throw new Error("expected reveals");
    expect(trio).toContain(String(firstResolution.identityCardId));
    expect(trio).toContain(String(secondResolution.identityCardId));
    expect(secondResolution.identityCardId).not.toBe(firstResolution.identityCardId);

    const committed = commitSettlement(resolveEveryDrop(current), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    // At commit the pooled pair is gone from the pool for good (not duplicated by the new reveals, which are drawn
    // from the rebuilt trio): the pool holds the Tier-A candidate and the two new Tier-B reveals, once each.
    expect(committed.run.shared.candidates.map((candidate) => String(candidate.identityCardId))).toEqual([
      "18001a",
      String(firstResolution.identityCardId),
      String(secondResolution.identityCardId),
    ]);
    const deckAfterCommit = committed.run.shared.influenceDeck.byTier.B;
    expect(deckAfterCommit).toHaveLength(1);
    expect(trio).toContain(String(deckAfterCommit[0]));
    expect(deckAfterCommit[0]).not.toBe(firstResolution.identityCardId);
    expect(deckAfterCommit[0]).not.toBe(secondResolution.identityCardId);
    expect(committed.run.shared.influenceDeck.byTier.A).toHaveLength(17);
    expect(markedSlotsOf(committed.run, 1, "C")).toEqual([true, true, true]);

    // Both Agents recruit their reveal into R-01/B; returning the unchosen afterwards cannot put the pooled pair
    // (already back in the deck) into it a second time.
    const firstRecruit = recruitHero(
      committed.run,
      { agent: "A1", reality: 1, completedTier: "C", identityCardId: firstResolution.identityCardId },
      NOW,
    );
    if (!firstRecruit.ok) throw new Error(firstRecruit.problems.map((problem) => problem.message).join(" "));
    const secondRecruit = recruitHero(
      firstRecruit.value,
      { agent: "A2", reality: 1, completedTier: "C", identityCardId: secondResolution.identityCardId },
      NOW,
    );
    if (!secondRecruit.ok) throw new Error(secondRecruit.problems.map((problem) => problem.message).join(" "));
    const returned = returnUnchosen(secondRecruit.value, 1, "C", NOW);
    expect(returned.shared.candidates.map((candidate) => String(candidate.identityCardId))).toEqual(["18001a"]);
    expect(returned.shared.influenceDeck.byTier.B).toEqual(deckAfterCommit);
    expect(returned.agents[0].heroDocument[1].B.recruit).toBe(firstResolution.identityCardId);
    expect(returned.agents[1].heroDocument[1].B.recruit).toBe(secondResolution.identityCardId);
  });

  it("marks the winning box and earns no award when the tier is exhausted beyond rebuilding", () => {
    const run = withLockedHeroes(baseRun(), heroDecksByTier().B);
    const exhausted: EndeavorRun = {
      ...run,
      shared: {
        ...run.shared,
        influenceDeck: { byTier: { ...run.shared.influenceDeck.byTier, B: [] } },
        candidates: [],
      },
    };
    const waiting = waitingAt(exhausted, 1, 1);
    const settled = settleEncounter(
      waiting,
      {
        nodeId: waiting.activeAttempt!.nodeId,
        outcome: WIN,
        minionsDefeated: { A1: [], A2: [] },
        sideSchemesDefeated: 0,
      },
      NOW,
    );
    if (settled.kind !== "draft") throw new Error(`expected a win draft, got ${settled.kind}`);
    expect(settled.draft.influence).toEqual([]);
    const committed = commitSettlement(resolveEveryDrop(settled.run), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    expect(markedSlotsOf(committed.run, 1, "C")).toEqual([true, false, false]);
    expect(committed.run.shared.candidates).toEqual([]);
    expect(committed.run.shared.influenceDeck.byTier.B).toEqual([]);
  });

  it("drops the second Agent's chosen reveal when the first took the sole rebuildable hero", () => {
    // One rebuildable Tier-B hero (01001a, pooled as a candidate) and every other Tier-B hero documented: the
    // awards offer reveal-or-loot, Agent 1's reveal resets the deck around that hero and takes it, and Agent 2's
    // reveal then has nothing to rebuild — no refusal, the award simply drops, as on the forced path.
    const locked = heroDecksByTier().B.filter((hero) => String(hero) !== "01001a");
    let run = withLockedHeroes(baseRun(), locked);
    run = {
      ...run,
      shared: {
        ...run.shared,
        influenceDeck: { byTier: { ...run.shared.influenceDeck.byTier, B: [] } },
        candidates: [candidateOf("01001a", "B"), candidateOf("18001a", "A")],
      },
    };
    const waiting = waitingAt(run, 1, 1);
    const settled = settleEncounter(
      waiting,
      {
        nodeId: waiting.activeAttempt!.nodeId,
        outcome: WIN,
        minionsDefeated: { A1: [], A2: [] },
        sideSchemesDefeated: 0,
      },
      NOW,
    );
    if (settled.kind !== "draft") throw new Error(`expected a win draft, got ${settled.kind}`);
    expect(settled.draft.influence.map((award) => award.options)).toEqual([
      ["reveal", "loot"],
      ["reveal", "loot"],
    ]);

    const firstChoice = chooseInfluence(settled.run, "A1", "reveal");
    if (!firstChoice.ok) throw new Error(firstChoice.problems.map((problem) => problem.message).join(" "));
    let current = firstChoice.run;
    const firstAward = current.pendingSettlement?.influence.find((award) => award.agent === "A1");
    const firstResolution = firstAward?.resolution;
    if (firstResolution?.kind !== "reveal") throw new Error("expected Agent 1's reveal");
    expect(firstResolution.identityCardId).toBe(cardId("01001a"));
    const resetRolls = current.shared.rolls.filter((roll) => roll.purpose === "influence:reset:B");
    expect(resetRolls).toHaveLength(1);
    expect(resetRolls[0]?.result).toBe("Tier B influence deck reset: rebuilt 1 hero");
    expect(current.shared.candidates.map((candidate) => String(candidate.identityCardId))).toEqual(["18001a"]);
    expect(current.shared.influenceDeck.byTier.B).toEqual([]);

    const rollsBeforeSecond = current.shared.rolls.length;
    const secondChoice = chooseInfluence(current, "A2", "reveal");
    if (!secondChoice.ok) throw new Error(secondChoice.problems.map((problem) => problem.message).join(" "));
    current = secondChoice.run;
    // Agent 2's award is dropped from the draft (not answered, not refused) and the failed draw moved nothing.
    expect(current.pendingSettlement?.influence.map((award) => award.agent)).toEqual(["A1"]);
    expect(current.shared.rolls).toHaveLength(rollsBeforeSecond);
    expect(current.shared.candidates.map((candidate) => String(candidate.identityCardId))).toEqual(["18001a"]);
    expect(current.shared.influenceDeck.byTier.B).toEqual([]);

    const committed = commitSettlement(resolveEveryDrop(current), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    expect(committed.run.shared.candidates.map((candidate) => String(candidate.identityCardId))).toEqual([
      "18001a",
      "01001a",
    ]);
    expect(committed.run.shared.influenceDeck.byTier.B).toEqual([]);
    expect(markedSlotsOf(committed.run, 1, "C")).toEqual([true, false, false]);
  });

  it("undoes a reset settlement back to the pre-settlement Candidate Pool and deck partition", () => {
    // The consistent case for the undo: an empty Tier-B deck, the tier's only undocumented heroes
    // pooled as candidates, no nowhere heroes between the deck and the pool.
    const pair = ["01001a", "19001a"];
    const locked = heroDecksByTier().B.filter((hero) => !pair.includes(String(hero)));
    let run = withLockedHeroes(baseRun(), locked, { reality: 1, tier: "B" });
    run = {
      ...run,
      shared: {
        ...run.shared,
        influenceDeck: { byTier: { ...run.shared.influenceDeck.byTier, B: [] } },
        candidates: [candidateOf("01001a", "B"), candidateOf("19001a", "B"), candidateOf("18001a", "A")],
      },
    };
    expect(run.shared.candidates.map((candidate) => String(candidate.identityCardId)).sort()).toEqual([
      "01001a",
      "18001a",
      "19001a",
    ]);
    expect(run.shared.influenceDeck.byTier.B).toEqual([]);

    const waiting = waitingAt(run, 1, 1);
    const settled = settleEncounter(
      waiting,
      {
        nodeId: waiting.activeAttempt!.nodeId,
        outcome: WIN,
        minionsDefeated: { A1: [], A2: [] },
        sideSchemesDefeated: 0,
      },
      NOW,
    );
    if (settled.kind !== "draft") throw new Error(`expected a win draft, got ${settled.kind}`);
    let current = settled.run;
    for (const agent of ["A1", "A2"] as const) {
      const chosen = chooseInfluence(current, agent, "reveal");
      if (!chosen.ok) throw new Error(chosen.problems.map((problem) => problem.message).join(" "));
      current = chosen.run;
    }
    const committed = commitSettlement(resolveEveryDrop(current), NOW);
    if (!committed.ok) throw new Error(committed.problems.map((problem) => problem.message).join(" "));
    // Both pooled Tier-B heroes were rebuilt and revealed again: the deck is empty, the pool holds the Tier-A
    // candidate and the two new reveals, and the settle event records what the reset returned.
    expect(committed.run.shared.influenceDeck.byTier.B).toEqual([]);
    expect(committed.run.shared.candidates.map((candidate) => String(candidate.identityCardId)).sort()).toEqual([
      "01001a",
      "18001a",
      "19001a",
    ]);
    const settleEvent = committed.run.history.at(-1);
    if (!settleEvent || settleEvent.kind !== "settle" || !("influenceResetReturns" in settleEvent.detail)) {
      throw new Error("expected the settlement to record its reset returns");
    }
    expect(
      settleEvent.detail.influenceResetReturns?.map((candidate) => String(candidate.identityCardId)).sort(),
    ).toEqual(["01001a", "19001a"]);

    const undone = undoLatestSettlement(committed.run, NOW);
    if (!undone.ok) throw new Error(undone.problems.map((problem) => problem.message).join(" "));
    // The settlement did not happen: the same three Candidate records are pooled (provenance intact), the Tier-B
    // deck is empty again, the Tier-A deck never moved, and no box stays marked.
    expect(
      [...undone.run.shared.candidates].sort((left, right) =>
        String(left.identityCardId).localeCompare(String(right.identityCardId)),
      ),
    ).toEqual([candidateOf("01001a", "B"), candidateOf("18001a", "A"), candidateOf("19001a", "B")]);
    expect(undone.run.shared.influenceDeck.byTier.B).toEqual([]);
    expect(undone.run.shared.influenceDeck.byTier.A).toHaveLength(17);
    expect(markedSlotsOf(undone.run, 1, "C")).toEqual([false, false, false]);
  });
});
