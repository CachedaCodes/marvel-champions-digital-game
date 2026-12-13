import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import {
  INFLUENCE_TIERS,
  awardForWin,
  cellComplete,
  drawInfluence,
  heroDecksByTier,
  influenceLootTierOf,
  lockedRealityOf,
  markedSlotsOf,
  playableHeroesOf,
  progressOf,
  recruitHero,
  returnUnchosen,
  slotForWin,
  suitUp,
  targetTierOf,
  type EndeavorRun,
  type InfluenceAward,
  type RunEvent,
  type SettlementDetail,
} from "../index.js";
import { resetExcludedHeroIdsOf } from "./influence.js";
import type { InfluenceTier, RealityNumber } from "../data/realities.js";

const NOW = "2026-12-09T10:00:00.000Z";

function baseRun(seed = 4242): EndeavorRun {
  const built = suitUp({
    agents: [
      { hero: cardId("08001a"), aspect: "aggression" }, // Black Widow
      { hero: cardId("10001a"), aspect: "protection" }, // Hulk
    ],
    seed,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!built.ok) throw new Error(built.problems.join(" "));
  return built.run;
}

/** Appends a fabricated standing settlement (only the fields the influence rules read), newest last. */
function withWin(run: EndeavorRun, reality: RealityNumber, dz: number, outcome: "win" | "loss" = "win"): EndeavorRun {
  const detail = { outcome, reality, dz } as unknown as SettlementDetail;
  const event: RunEvent = {
    n: run.history.length + 1,
    at: NOW,
    kind: "settle",
    agent: "shared",
    result: "synthetic",
    detail,
  };
  return { ...run, history: [...run.history, event] };
}

const withWins = (run: EndeavorRun, wins: readonly (readonly [RealityNumber, number])[]): EndeavorRun =>
  wins.reduce((current, [reality, dz]) => withWin(current, reality, dz), run);

/** The DZ numbers, in printed order, whose wins fill each tier's three boxes (the shared middle box repeats a DZ). */
const SLOT_DZS: Readonly<Record<InfluenceTier, readonly number[]>> = {
  C: [1, 2, 3],
  B: [4, 5, 4],
  A: [6, 7, 8],
  S: [9, 10, 9],
};

const candidateOf = (identityCardId: string, tier: InfluenceTier = "B") => ({
  identityCardId: cardId(identityCardId),
  tier,
  revealedBy: "A1" as const,
  settlement: null,
  source: { reality: 1 as const, tier: "C" as const, slot: 1 as const },
});

/**
 * Fabricates a run where every hero of `tier` already sits in a document cell, so none of them can be rebuilt into
 * that tier's Influence Deck. The survivors are simply dealt across both documents' cells, in order.
 */
function withLockedTierHeroes(run: EndeavorRun, tier: InfluenceTier): EndeavorRun {
  const heroes = heroDecksByTier()[tier];
  let next = 0;
  const agents = run.agents.map((seated) => {
    let heroDocument = seated.heroDocument;
    for (const reality of [1, 2, 3, 4, 5, 6] as const) {
      for (const cellTier of INFLUENCE_TIERS) {
        const hero = heroes[next++];
        if (hero) {
          heroDocument = {
            ...heroDocument,
            [reality]: { ...heroDocument[reality], [cellTier]: { recruit: hero } },
          };
        }
      }
    }
    return { ...seated, heroDocument };
  });
  return { ...run, agents: agents as unknown as EndeavorRun["agents"] };
}

/** Writes a hero into one Agent's document cell (the shape a recruit leaves behind). */
function withDocumentRecruit(
  run: EndeavorRun,
  agent: "A1" | "A2",
  reality: RealityNumber,
  tier: InfluenceTier,
  hero: string,
): EndeavorRun {
  return {
    ...run,
    agents: run.agents.map((seated) =>
      seated.id === agent
        ? {
            ...seated,
            heroDocument: {
              ...seated.heroDocument,
              [reality]: { ...seated.heroDocument[reality], [tier]: { recruit: cardId(hero) } },
            },
          }
        : seated,
    ) as unknown as EndeavorRun["agents"],
  };
}

describe("influence checkboxes", () => {
  it("marks the DZ's own slot, then the shared middle slot, and stops when the cell is full", () => {
    let run = baseRun();
    run = withWins(run, [[1, 4]]);
    expect(markedSlotsOf(run, 1, "B")).toEqual([true, false, false]);
    run = withWin(run, 1, 5);
    expect(markedSlotsOf(run, 1, "B")).toEqual([true, false, true]);
    // A repeat of DZ-4 fills the printed `DZ 4/5` box.
    run = withWin(run, 1, 4);
    expect(markedSlotsOf(run, 1, "B")).toEqual([true, true, true]);
    // A fourth completion is a farming run: it marks nothing and earns no award.
    const farmed = withWin(run, 1, 5);
    expect(slotForWin(farmed, { reality: 1, dz: 5 })).toBeNull();
    expect(awardForWin(farmed, { reality: 1, dz: 5, agent: "A1" })).toEqual({ ok: true, value: null });
  });

  it("derives the marks from the standing wins, so an undone settlement unmarks its slot", () => {
    const run = withWins(baseRun(), [
      [1, 1],
      [1, 2],
      [1, 3],
    ]);
    expect(cellComplete(run, 1, "C")).toBe(true);
    // The log without those events (what 07's undo filter leaves) has no marks: this is the derivation, not a flag.
    expect(cellComplete({ ...run, history: [] }, 1, "C")).toBe(false);
    expect(markedSlotsOf(run, 1, "C")).toEqual([true, true, true]);
  });

  it("gives both Agents the same mark for the same win", () => {
    const run = baseRun();
    const first = awardForWin(run, { reality: 1, dz: 1, agent: "A1" });
    const second = awardForWin(run, { reality: 1, dz: 1, agent: "A2" });
    if (!first.ok || !second.ok) throw new Error("expected both awards");
    expect(first.value?.slot).toBe(1);
    expect(second.value?.slot).toBe(1);
    expect(first.value?.options).toEqual(["reveal"]);
  });
});

describe("the influence award", () => {
  it("offers the Loot alternative only once a target-tier candidate has been collected", () => {
    const run = baseRun();
    const forced = awardForWin(run, { reality: 1, dz: 1, agent: "A1" });
    if (!forced.ok) throw new Error("expected an award");
    expect(forced.value?.options).toEqual(["reveal"]);

    const collected = { ...run, shared: { ...run.shared, candidates: [candidateOf("01001a")] } };
    const both = awardForWin(collected, { reality: 1, dz: 1, agent: "A1" });
    if (!both.ok) throw new Error("expected an award");
    expect(both.value?.options).toEqual(["reveal", "loot"]);
    expect(both.value && influenceLootTierOf(both.value)).toBe("L-2");
  });

  it("offers a reveal when the target tier's deck is empty but heroes can be rebuilt into it", () => {
    const run = baseRun();
    const empty: EndeavorRun = {
      ...run,
      shared: {
        ...run.shared,
        influenceDeck: { byTier: { ...run.shared.influenceDeck.byTier, B: [] } },
      },
    };
    // No Tier-B hero has been recruited or started as, so the whole tier can be rebuilt: a reveal is offered.
    const rebuilt = awardForWin(empty, { reality: 1, dz: 1, agent: "A1" });
    if (!rebuilt.ok) throw new Error("expected a reveal award from a rebuildable deck");
    expect(rebuilt.value?.options).toEqual(["reveal"]);

    // Once a Tier-B candidate has been collected, the Loot alternative joins it (the candidate can also be rebuilt
    // into the deck and revealed again, so loot is no longer the only option).
    const collected: EndeavorRun = { ...empty, shared: { ...empty.shared, candidates: [candidateOf("01001a")] } };
    const both = awardForWin(collected, { reality: 1, dz: 1, agent: "A1" });
    if (!both.ok) throw new Error("expected a reveal-or-loot award");
    expect(both.value?.options).toEqual(["reveal", "loot"]);
    expect(both.value && influenceLootTierOf(both.value)).toBe("L-2");
  });

  it("earns no award when nothing of the target tier can be rebuilt and no candidate exists", () => {
    const run = withLockedTierHeroes(baseRun(), "B");
    const empty: EndeavorRun = {
      ...run,
      shared: {
        ...run.shared,
        influenceDeck: { byTier: { ...run.shared.influenceDeck.byTier, B: [] } },
      },
    };
    // Every Tier-B hero is already in a document: the box still marks, but there is no award and no refusal.
    expect(awardForWin(empty, { reality: 1, dz: 1, agent: "A1" })).toEqual({ ok: true, value: null });

    // The fallback chain's other arm is unchanged: a collected candidate of the tier still earns the Loot Drop alone
    // when the tier cannot be rebuilt (here the pooled hero is one the documents already hold).
    const collected: EndeavorRun = { ...empty, shared: { ...empty.shared, candidates: [candidateOf("01001a")] } };
    const loot = awardForWin(collected, { reality: 1, dz: 1, agent: "A1" });
    if (!loot.ok) throw new Error("expected a loot award");
    expect(loot.value?.options).toEqual(["loot"]);
  });

  it("marks a box whose next cell the build does not run, and awards nothing", () => {
    // Reality 04's Tier B completes into Tier A, which prints only Heroic rows: the win marks the box, but there is
    // nowhere to recruit, so no reveal (or Loot) is drawn and the settlement cannot fail on an unusable deck.
    const run = withWins(baseRun(), [
      [4, 4],
      [4, 5],
    ]);
    const unusable: EndeavorRun = {
      ...run,
      shared: {
        ...run.shared,
        influenceDeck: { byTier: { ...run.shared.influenceDeck.byTier, A: [] } },
      },
    };
    expect(slotForWin(unusable, { reality: 4, dz: 4 })).toEqual({ reality: 4, tier: "B", slot: 2 });
    expect(awardForWin(unusable, { reality: 4, dz: 4, agent: "A1" })).toEqual({ ok: true, value: null });
  });

  it("draws one weighted position, removes the hero, and logs the reveal's purpose", () => {
    const run = baseRun();
    const award: InfluenceAward = {
      agent: "A1",
      reality: 1,
      tier: "C",
      slot: 1,
      options: ["reveal"],
      resolution: null,
    };
    const before = run.shared.influenceDeck.byTier.B.length;
    const drawn = drawInfluence(
      {
        rng: run.shared.rng,
        rolls: run.shared.rolls,
        influenceDeck: run.shared.influenceDeck,
        candidates: run.shared.candidates,
        resetExcludedHeroIds: resetExcludedHeroIdsOf(run),
      },
      award,
    );
    if (!drawn.ok) throw new Error("expected a draw");
    const resolution = drawn.value.award.resolution;
    expect(resolution?.kind).toBe("reveal");
    if (resolution?.kind !== "reveal") return;
    expect(drawn.value.state.influenceDeck.byTier.B).toHaveLength(before - 1);
    expect(drawn.value.state.influenceDeck.byTier.B).not.toContain(resolution.identityCardId);
    expect(drawn.value.state.rng.draws).toBe(run.shared.rng.draws + 1);
    const roll = drawn.value.state.rolls.at(-1);
    expect(roll?.purpose).toBe("influence:reveal:B");
    expect(roll?.value).toBe(resolution.deckIndex);
    expect(roll?.result).toContain("Tier B");
    expect(targetTierOf(drawn.value.award)).toBe("B");
  });

  it("resets an empty tier deck at draw time: pooled tier candidates return, recruited heroes do not", () => {
    // Nebula (22001a) already sits in Agent 1's R-01/Tier-B cell, so a Tier-B reset must leave her out.
    const seated = withDocumentRecruit(baseRun(), "A1", 1, "B", "22001a");
    const run: EndeavorRun = {
      ...seated,
      shared: {
        ...seated.shared,
        influenceDeck: { byTier: { ...seated.shared.influenceDeck.byTier, B: [] } },
        candidates: [candidateOf("01001a"), candidateOf("19001a"), candidateOf("18001a", "A")],
      },
    };
    const award: InfluenceAward = {
      agent: "A1",
      reality: 1,
      tier: "C",
      slot: 1,
      options: ["reveal", "loot"],
      resolution: null,
    };
    const drawn = drawInfluence(
      {
        rng: run.shared.rng,
        rolls: run.shared.rolls,
        influenceDeck: run.shared.influenceDeck,
        candidates: run.shared.candidates,
        resetExcludedHeroIds: resetExcludedHeroIdsOf(run),
      },
      award,
    );
    if (!drawn.ok) throw new Error("expected the reset draw");
    const resolution = drawn.value.award.resolution;
    if (resolution?.kind !== "reveal") throw new Error("expected a reveal");

    // Every Tier-B hero except the recruited Nebula is rebuilt (24), shuffled with one logged draw per shuffle
    // position, then the reveal itself is one more: the stream and the log advance together, 25 draws in all.
    const resetRolls = drawn.value.state.rolls.filter((roll) => roll.purpose === "influence:reset:B");
    expect(resetRolls).toHaveLength(24);
    expect(resetRolls.every((roll) => roll.result === "Tier B influence deck reset: rebuilt 24 heroes")).toBe(true);
    expect(drawn.value.state.rolls.at(-1)?.purpose).toBe("influence:reveal:B");
    expect(drawn.value.state.rng.draws).toBe(25);

    // The two pooled Tier-B candidates left the pool back into the deck; the Tier-A candidate is untouched.
    expect(drawn.value.state.candidates).toEqual([
      {
        identityCardId: cardId("18001a"),
        tier: "A",
        revealedBy: "A1",
        settlement: null,
        source: { reality: 1, tier: "C", slot: 1 },
      },
    ]);
    // What remains in the deck, plus the hero just revealed, is exactly the rebuilt tier: no Nebula, no duplicates,
    // and every other Tier-B hero present once.
    const deck = drawn.value.state.influenceDeck.byTier.B;
    expect(deck).toHaveLength(23);
    expect(deck).not.toContain(cardId("22001a"));
    expect(deck).not.toContain(resolution.identityCardId);
    expect([...deck, resolution.identityCardId].map(String).sort()).toEqual([
      "01001a",
      "01040a",
      "05001a",
      "13001a",
      "19001a",
      "21031a",
      "23001a",
      "28001a",
      "31001a",
      "32001a",
      "32030a",
      "40037a",
      "44001a",
      "50034a",
      "52001a",
      "54001a",
      "58001a",
      "59001a",
      "60001a",
      "60037a",
      "61001a",
      "62001a",
      "63001a",
      "64001a",
    ]);
  });

  it("still refuses a draw handed an award no hero can be rebuilt for", () => {
    const seated = withLockedTierHeroes(baseRun(), "B");
    const run: EndeavorRun = {
      ...seated,
      shared: {
        ...seated.shared,
        influenceDeck: { byTier: { ...seated.shared.influenceDeck.byTier, B: [] } },
        candidates: [],
      },
    };
    const award: InfluenceAward = {
      agent: "A1",
      reality: 1,
      tier: "C",
      slot: 1,
      options: ["reveal"],
      resolution: null,
    };
    const drawn = drawInfluence(
      {
        rng: run.shared.rng,
        rolls: run.shared.rolls,
        influenceDeck: run.shared.influenceDeck,
        candidates: run.shared.candidates,
        resetExcludedHeroIds: resetExcludedHeroIdsOf(run),
      },
      award,
    );
    expect(drawn.ok).toBe(false);
    if (!drawn.ok) expect(drawn.problems[0]?.code).toBe("influence_deck_empty");
  });
});

describe("recruiting", () => {
  const complete = (): EndeavorRun =>
    withWins(baseRun(), [
      [1, 1],
      [1, 2],
      [1, 3],
    ]);

  it("writes the candidate into the next tier of the same Reality and consumes it", () => {
    const withCandidate: EndeavorRun = {
      ...complete(),
      shared: { ...complete().shared, candidates: [candidateOf("01001a")] },
    };
    const recruited = recruitHero(
      withCandidate,
      { agent: "A1", reality: 1, completedTier: "C", identityCardId: cardId("01001a") },
      NOW,
    );
    if (!recruited.ok) throw new Error(recruited.problems.map((problem) => problem.message).join(" "));
    const agent = recruited.value.agents[0];
    expect(agent.heroDocument[1].B.recruit).toBe(cardId("01001a"));
    expect(recruited.value.shared.candidates).toHaveLength(0);
    // The recruit event, then its first-recruit achievement payment (ticket 21).
    expect(recruited.value.history.at(-2)?.kind).toBe("recruit");
    expect(recruited.value.history.at(-1)).toMatchObject({
      kind: "achievement",
      detail: { lineId: "first-recruit", agents: ["A1"] },
    });
    expect(lockedRealityOf(recruited.value, cardId("01001a"))).toBe(1);
    expect(playableHeroesOf(recruited.value, "A1", 1)).toEqual([cardId("08001a"), cardId("01001a")]);
  });

  it("refuses an incomplete cell, an occupied cell, a tier mismatch and a hero locked elsewhere", () => {
    const run = complete();
    const withCandidates: EndeavorRun = {
      ...run,
      shared: {
        ...run.shared,
        candidates: [candidateOf("01001a"), { ...candidateOf("18001a"), tier: "A" as const }],
      },
    };
    const incomplete = recruitHero(
      withCandidates,
      { agent: "A1", reality: 1, completedTier: "B", identityCardId: cardId("01001a") },
      NOW,
    );
    expect(incomplete.ok).toBe(false);
    if (!incomplete.ok) expect(incomplete.problems[0]?.code).toBe("influence_slot_not_marked");

    const mismatched = recruitHero(
      withCandidates,
      { agent: "A1", reality: 1, completedTier: "C", identityCardId: cardId("18001a") },
      NOW,
    );
    expect(mismatched.ok).toBe(false);
    if (!mismatched.ok) expect(mismatched.problems[0]?.code).toBe("candidate_tier_mismatch");

    const once = recruitHero(
      withCandidates,
      { agent: "A1", reality: 1, completedTier: "C", identityCardId: cardId("01001a") },
      NOW,
    );
    if (!once.ok) throw new Error("expected the first recruit");
    const occupied = recruitHero(
      { ...once.value, shared: { ...once.value.shared, candidates: [candidateOf("16001a")] } },
      { agent: "A1", reality: 1, completedTier: "C", identityCardId: cardId("16001a") },
      NOW,
    );
    expect(occupied.ok).toBe(false);
    if (!occupied.ok) expect(occupied.problems[0]?.code).toBe("recruit_cell_occupied");
  });

  it("returns the unchosen candidates only after both Agents have recruited", () => {
    const runWithPool = (): EndeavorRun => {
      const run = complete();
      return {
        ...run,
        shared: {
          ...run.shared,
          candidates: [candidateOf("01001a"), candidateOf("16001a"), candidateOf("04001a")],
        },
      };
    };
    const pool = runWithPool();
    const first = recruitHero(
      pool,
      { agent: "A1", reality: 1, completedTier: "C", identityCardId: cardId("01001a") },
      NOW,
    );
    if (!first.ok) throw new Error("expected the first recruit");
    // Agent 1's recruit must not delete Agent 2's options from the shared pool.
    const waiting = returnUnchosen(first.value, 1, "C", NOW);
    expect(waiting).toBe(first.value);

    const second = recruitHero(
      first.value,
      { agent: "A2", reality: 1, completedTier: "C", identityCardId: cardId("04001a") },
      NOW,
    );
    if (!second.ok) throw new Error("expected the second recruit");
    const returned = returnUnchosen(second.value, 1, "C", NOW);
    expect(returned).not.toBe(second.value);
    expect(returned.shared.candidates).toHaveLength(0);
    expect(returned.shared.influenceDeck.byTier.B.at(-1)).toBe(cardId("16001a"));
    expect(returned.history.at(-1)?.kind).toBe("influence-return");
  });

  it("reports the campaign's next step, derived from the marks and the documents", () => {
    expect(progressOf(baseRun(), "A1")).toEqual({ reality: 1, tier: "C", step: "play" });
    const complete = withWins(baseRun(), [
      [1, 1],
      [1, 2],
      [1, 3],
    ]);
    expect(progressOf(complete, "A1")).toEqual({ reality: 1, tier: "C", step: "recruit" });
  });

  it("ends the build at Reality 04 Tier B, never asking for a tier it cannot play", () => {
    // Everything before Reality 04 Tier B is complete and recruited; Reality 04's Heroic rows are not in the build.
    const played: readonly (readonly [RealityNumber, InfluenceTier])[] = [
      ...([1, 2, 3] as const).flatMap((reality) => INFLUENCE_TIERS.map((tier) => [reality, tier] as const)),
      [4, "C"],
    ];
    let run = withWins(
      baseRun(),
      played.flatMap(([reality, tier]) => SLOT_DZS[tier].map((dz) => [reality, dz] as const)),
    );
    for (const [reality, tier] of played) run = withDocumentRecruit(run, "A1", reality, tier, "01001a");
    // The recruit the completed Reality 04 Tier C earned sits in the Tier-B cell (the loop above marks the
    // completed cells); with it written, Tier B is the next tier to play, not a recruit still owed for Tier C.
    run = withDocumentRecruit(run, "A1", 4, "B", "01001a");
    expect(progressOf(run, "A1")).toEqual({ reality: 4, tier: "B", step: "play" });

    run = withWins(
      run,
      SLOT_DZS.B.map((dz) => [4, dz] as const),
    );
    // Tier B completes into Tier A, which prints only Heroic rows: no recruit is asked and the run is complete.
    expect(progressOf(run, "A1")).toEqual({ reality: 4, tier: "B", step: "complete" });
  });
});

describe("hero locks", () => {
  it("locks the starting heroes to R-01 too", () => {
    const run = baseRun();
    expect(lockedRealityOf(run, cardId("08001a"))).toBe(1);
    expect(playableHeroesOf(run, "A2", 1)).toEqual([cardId("10001a")]);
    expect(lockedRealityOf(run, cardId("01001a"))).toBeNull();
  });

  it("refuses a hero either Agent has already recruited, even while the candidate is still pooled", () => {
    // A1 already holds Ghost-Spider in R-01/B; R-02's Tier C is completed and its B cell is empty, and the same hero is
    // still (inconsistently) in the pool: the lock is what refuses it, not the pool or the cell.
    let run = withDocumentRecruit(baseRun(), "A1", 1, "B", "27001a");
    run = withWins(run, [
      [2, 1],
      [2, 2],
      [2, 3],
    ]);
    run = {
      ...run,
      shared: { ...run.shared, candidates: [{ ...candidateOf("27001a"), tier: "B" as const }] },
    };
    const refused = recruitHero(
      run,
      { agent: "A1", reality: 2, completedTier: "C", identityCardId: cardId("27001a") },
      NOW,
    );
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems[0]?.code).toBe("hero_already_recruited");
  });
});
