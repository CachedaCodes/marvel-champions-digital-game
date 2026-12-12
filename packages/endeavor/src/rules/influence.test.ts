import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import {
  INFLUENCE_TIERS,
  awardForWin,
  cellComplete,
  drawInfluence,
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

  it("refuses loudly when the target tier's deck is empty and nothing of that tier was collected", () => {
    const run = baseRun();
    const empty: EndeavorRun = {
      ...run,
      shared: {
        ...run.shared,
        influenceDeck: { byTier: { ...run.shared.influenceDeck.byTier, B: [] } },
      },
    };
    const refused = awardForWin(empty, { reality: 1, dz: 1, agent: "A1" });
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems[0]?.code).toBe("influence_deck_empty");

    // With one Tier-B candidate collected, the Loot alternative alone is still legal (there is nothing to reveal).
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
      { rng: run.shared.rng, rolls: run.shared.rolls, influenceDeck: run.shared.influenceDeck },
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
    expect(recruited.value.history.at(-1)?.kind).toBe("recruit");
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
