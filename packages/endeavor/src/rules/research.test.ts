import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  RESEARCH_BUNDLE_BY_FACE,
  RESEARCH_COST,
  bucketKeyOf,
  buyResearchBundle,
  emptyAssetPool,
  poolCopies,
  researchCheck,
  suitUp,
  type AgentId,
  type CardTier,
  type EndeavorAgent,
  type EndeavorRun,
  type PoolAspect,
  type ResearchDetail,
} from "../index.js";

/**
 * Research and Development (ticket 19): 750 XP for a bundle of one unlocked Aspect, the D6 and every card drawn from
 * the run's stream, per-card fallback S→A→B, 100 XP compensation below B, and one event listing the granted cards.
 */
const NOW = "2026-12-10T12:00:00.000Z";

function runWithSeed(seed: number): EndeavorRun {
  const result = suitUp({
    agents: [
      { hero: cardId("08001a"), aspect: "aggression" },
      { hero: cardId("10001a"), aspect: "protection" },
    ],
    seed,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!result.ok) throw new Error(`Suit-Up failed: ${result.problems.join("; ")}`);
  return result.run;
}

const agentOf = (run: EndeavorRun, id: AgentId = "A1"): EndeavorAgent => {
  const agent = run.agents.find((candidate) => candidate.id === id);
  if (!agent) throw new Error(`unreachable: ${id} is not seated`);
  return agent;
};

const withAgent = (run: EndeavorRun, id: AgentId, agent: EndeavorAgent): EndeavorRun => ({
  ...run,
  agents: run.agents.map((current) => (current.id === id ? agent : current)) as [EndeavorAgent, EndeavorAgent],
});

/** A1 holding enough XP to buy (the fixture does not grind for it). */
function rich(run: EndeavorRun, xp = 5000): EndeavorRun {
  return withAgent(run, "A1", { ...agentOf(run), xp });
}

const bought = (run: EndeavorRun, aspect: PoolAspect = "aggression", agent: AgentId = "A1"): EndeavorRun => {
  const outcome = buyResearchBundle(run, agent, aspect, NOW);
  if (!outcome.ok) throw new Error(outcome.problems.map((problem) => problem.message).join("; "));
  return outcome.run;
};

/** The run's Supply with every bucket of those tiers of that Aspect emptied. */
function drain(run: EndeavorRun, aspect: PoolAspect, tiers: readonly CardTier[]): EndeavorRun {
  const supplies: Record<string, number> = { ...run.shared.assetPool.supplies };
  for (const key of Object.keys(supplies)) {
    if (tiers.some((tier) => key.startsWith(`${aspect}:${tier}:`))) supplies[key] = 0;
  }
  return { ...run, shared: { ...run.shared, assetPool: { supplies } } };
}

const detailOf = (run: EndeavorRun): ResearchDetail => {
  // The bundle's own event: a first purchase trails its achievement payment behind it (ticket 21).
  const event = [...run.history].reverse().find((candidate) => candidate.kind === "research-and-development")!;
  return event.detail as ResearchDetail;
};

/** The first faces of these seeds, from the run's stream: seed 5 rolls 1, 1 rolls 2, 4 rolls 3, 6 rolls 4, 7 rolls 5, 2 rolls 6. */
const FACES: readonly { readonly seed: number; readonly face: number; readonly tiers: readonly CardTier[] }[] = [
  { seed: 5, face: 1, tiers: ["B", "B", "B"] },
  { seed: 1, face: 2, tiers: ["B", "B", "B"] },
  { seed: 4, face: 3, tiers: ["B", "A"] },
  { seed: 6, face: 4, tiers: ["B", "A"] },
  { seed: 7, face: 5, tiers: ["S"] },
  { seed: 2, face: 6, tiers: ["S"] },
];

describe("the printed bundle", () => {
  test("costs 750 XP and pays 3×B, 1×B+1×A or 1×S by face", () => {
    expect(RESEARCH_COST).toBe(750);
    expect(RESEARCH_BUNDLE_BY_FACE).toEqual({
      1: ["B", "B", "B"],
      2: ["B", "B", "B"],
      3: ["B", "A"],
      4: ["B", "A"],
      5: ["S"],
      6: ["S"],
    });
  });

  for (const { seed, face, tiers } of FACES) {
    test(`seed ${seed} rolls ${face} and grants ${tiers.join("+")}`, () => {
      const run = rich(runWithSeed(seed));
      const before = poolCopies(run.shared.assetPool);
      const next = bought(run);
      const agent = agentOf(next);

      expect(agent.xp).toBe(5000 - RESEARCH_COST);
      expect(agent.generalAssets.map((asset) => asset.cardTier)).toEqual([...tiers]);
      for (const asset of agent.generalAssets) {
        expect(asset.source).toBe("pool");
        const entry = ASSET_POOL_ENTRIES.find((candidate) => String(candidate.cardId) === String(asset.cardId))!;
        expect(entry.aspect).toBe("aggression");
      }
      expect(poolCopies(next.shared.assetPool)).toBe(before - tiers.length);

      const rolls = next.shared.rolls.slice(run.shared.rolls.length);
      expect(rolls.map((roll) => roll.purpose)).toEqual([
        "research-and-development:bundle",
        ...tiers.map((tier) => `research-and-development:${tier}`),
      ]);
      expect(rolls[0]?.value).toBe(face);

      const detail = detailOf(next);
      expect(detail).toMatchObject({ aspect: "aggression", cost: 750, roll: face, compensation: 0 });
      expect(detail.cards).toEqual(agent.generalAssets);
      // The same run and seed buy the same bundle.
      expect(agentOf(bought(rich(runWithSeed(seed)))).generalAssets).toEqual(agent.generalAssets);
    });
  }

  test("records the roll, the Aspect and the cards taken in one run event", () => {
    const next = bought(rich(runWithSeed(7)));
    const event = [...next.history].reverse().find((candidate) => candidate.kind === "research-and-development")!;
    expect(event.agent).toBe("A1");
    expect(event.result).toBe(
      "Agent 1 bought an R&D bundle of Aggression for 750 XP (rolled 5) and took 1 asset from the Supply.",
    );
    expect(next.schemaVersion).toBe(8);
  });

  test("leaves the other Agent and the deck alone", () => {
    const run = rich(runWithSeed(7));
    const next = bought(run);
    expect(agentOf(next, "A2")).toEqual(agentOf(run, "A2"));
    expect(next.agents[0].deck).toEqual(run.agents[0].deck);
    expect(next.agents[0].deckAssets).toEqual(run.agents[0].deckAssets);
  });

  test("has no per-visit or per-Agent limit: a second bundle can be bought at once", () => {
    const once = bought(rich(runWithSeed(7)));
    const twice = bought(once);
    // The first bundle trails its first-R&D achievement payment (ticket 21); the second bundle completes nothing new.
    expect(twice.history.map((event) => event.kind)).toEqual([
      "research-and-development",
      "achievement",
      "research-and-development",
    ]);
    const detail = detailOf(twice);
    expect(agentOf(twice).xp).toBe(5000 - 2 * RESEARCH_COST + detail.compensation);
    expect(agentOf(twice).generalAssets).toHaveLength(1 + detail.cards.length);
  });
});

describe("the check", () => {
  test("takes Basic, the starting Aspect and a learned Aspect, and refuses a locked one", () => {
    const run = rich(runWithSeed(7));
    expect(researchCheck(run, "A1", "basic")).toMatchObject({ ok: true, cost: RESEARCH_COST });
    expect(researchCheck(run, "A1", "aggression")).toMatchObject({ ok: true, cost: RESEARCH_COST });
    const locked = researchCheck(run, "A1", "justice");
    expect(locked).toEqual({
      ok: false,
      problems: [{ code: "aspect_not_unlocked", message: "Justice is an Aspect Agent 1 has not unlocked." }],
    });

    const learnedRun = withAgent(run, "A1", { ...agentOf(run), unlockedAspects: ["basic", "aggression", "justice"] });
    expect(researchCheck(learnedRun, "A1", "justice").ok).toBe(true);
    const next = bought(learnedRun, "justice");
    expect(detailOf(next).aspect).toBe("justice");
    expect(agentOf(next).generalAssets.length).toBeGreaterThan(0);
  });

  test("refuses when the Agent cannot pay, in Buy's own words, and writes nothing", () => {
    const run = rich(runWithSeed(7), 749);
    expect(researchCheck(run, "A1", "aggression")).toEqual({
      ok: false,
      problems: [{ code: "not_enough_xp", message: "Agent 1 has 749 XP; an R&D bundle costs 750." }],
    });
    const outcome = buyResearchBundle(run, "A1", "aggression", NOW);
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.problems[0]?.code).toBe("not_enough_xp");
  });

  test("refuses while an Encounter is in progress, a Settlement is pending, or a debrief is owed", () => {
    const attempt = {
      nodeId: "run-1/R-01/DZ-1/1",
      reality: 1,
      dz: 1,
      attempt: 1,
      scenarioId: "rhino",
      difficulty: "standard" as const,
      modularSetIds: [],
      rewardModularSetIds: [],
      seed: 1,
      launchedAt: NOW,
    };
    const busy: EndeavorRun = { ...rich(runWithSeed(7)), activeAttempt: attempt };
    expect(researchCheck(busy, "A1", "basic")).toMatchObject({
      ok: false,
      problems: [{ code: "attempt_in_progress" }],
    });

    // The pending gate in isolation: no Encounter launched (activeAttempt stays null), only the draft stands.
    const pending: EndeavorRun = {
      ...rich(runWithSeed(7)),
      pendingSettlement: {
        nodeId: attempt.nodeId,
        attempt,
        outcome: "win",
        reason: "villainDefeated",
        settledAt: NOW,
        xp: [],
        drops: [],
        tech: [],
        unbandedMinions: [],
        influence: [],
        rolls: null,
      },
    };
    expect(researchCheck(pending, "A1", "basic")).toMatchObject({
      ok: false,
      problems: [{ code: "settlement_pending" }],
    });

    const owed: EndeavorRun = { ...rich(runWithSeed(7)), debrief: { outcome: "win", at: NOW } };
    expect(researchCheck(owed, "A1", "basic")).toMatchObject({
      ok: false,
      problems: [{ code: "debrief_pending" }],
    });
  });
});

describe("an exhausted Supply", () => {
  test("falls down S→A→B within the Aspect, card by card", () => {
    const sDrained = bought(drain(rich(runWithSeed(7)), "aggression", ["S"]));
    expect(agentOf(sDrained).generalAssets.map((asset) => asset.cardTier)).toEqual(["A"]);
    expect(detailOf(sDrained).compensation).toBe(0);

    const saDrained = bought(drain(rich(runWithSeed(7)), "aggression", ["S", "A"]));
    expect(agentOf(saDrained).generalAssets.map((asset) => asset.cardTier)).toEqual(["B"]);

    // The mixed bundle keeps its order: its A card falls to B behind its own B card.
    const aDrained = bought(drain(rich(runWithSeed(4)), "aggression", ["A"]));
    expect(agentOf(aDrained).generalAssets.map((asset) => asset.cardTier)).toEqual(["B", "B"]);
    expect(aDrained.shared.rolls.map((roll) => roll.purpose)).toEqual([
      "research-and-development:bundle",
      "research-and-development:B",
      "research-and-development:A",
    ]);
  });

  test("draws without replacement: the last B copy pays one card, the rest pay compensation", () => {
    const base = rich(runWithSeed(5));
    const supplies: Record<string, number> = { ...base.shared.assetPool.supplies };
    for (const key of Object.keys(supplies)) {
      if (key.startsWith("aggression:B:")) supplies[key] = 0;
    }
    const onlyCopy = ASSET_POOL_ENTRIES.find(
      (entry) => entry.aspect === "aggression" && entry.cardTier === "B" && entry.quantity > 0,
    )!;
    supplies[bucketKeyOf(onlyCopy)] = 1;
    const run: EndeavorRun = { ...base, shared: { ...base.shared, assetPool: { supplies } } };

    const next = bought(run);
    expect(agentOf(next).generalAssets.map((asset) => asset.cardTier)).toEqual(["B"]);
    expect(agentOf(next).generalAssets[0]?.cardId).toBe(onlyCopy.cardId);
    expect(detailOf(next).compensation).toBe(200);
    expect(agentOf(next).xp).toBe(5000 - RESEARCH_COST + 200);
    expect(poolCopies(next.shared.assetPool)).toBe(poolCopies(run.shared.assetPool) - 1);
  });

  test("below B a card pays 100 XP compensation instead of a card, Basic included", () => {
    const empty: EndeavorRun = {
      ...rich(runWithSeed(5)),
      shared: { ...rich(runWithSeed(5)).shared, assetPool: emptyAssetPool() },
    };
    const next = bought(empty, "basic");
    expect(agentOf(next).generalAssets).toEqual([]);
    expect(detailOf(next)).toMatchObject({ aspect: "basic", roll: 1, compensation: 300 });
    expect(agentOf(next).xp).toBe(5000 - RESEARCH_COST + 300);
    // No card could be drawn, so no draw consumed the stream or entered the log.
    expect(next.shared.rolls.map((roll) => roll.purpose)).toEqual(["research-and-development:bundle"]);
    expect([...next.history].reverse().find((candidate) => candidate.kind === "research-and-development")?.result).toBe(
      "Agent 1 bought an R&D bundle of Basic for 750 XP (rolled 1) and took 0 assets from the Supply. " +
        "The Supply could not pay 3 of the 3 draws, so Agent 1 was paid 300 XP compensation instead.",
    );

    // Basic's Tier-C copies stand full, but the R&D chain stops at B: the card still pays compensation.
    const bDrained = bought(drain(rich(runWithSeed(5)), "basic", ["B"]), "basic");
    expect(agentOf(bDrained).generalAssets).toEqual([]);
    expect(detailOf(bDrained).compensation).toBe(300);
  });
});
