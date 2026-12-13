import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  LEARN_ASPECT_COST,
  emptyAssetPool,
  equipAsset,
  learnAspect,
  learnCheck,
  poolCopies,
  suitUp,
  type AgentId,
  type CardTier,
  type EndeavorAgent,
  type EndeavorRun,
  type OwnedAsset,
  type PoolAspect,
  type StartingAspect,
} from "../index.js";

/**
 * Learning a second Aspect (ticket 11): 2,500 XP for Justice or Leadership, the 8/5/2 pack from the Supply into General
 * Assets, the run's own stream for every draw, the Loot chain for an empty tier, and a short Supply still charged.
 */
const NOW = "2026-12-10T12:00:00.000Z";

function runWithHero(hero: string, aspect: StartingAspect, otherHero: string): EndeavorRun {
  const result = suitUp({
    agents: [
      { hero: cardId(hero), aspect },
      { hero: cardId(otherHero), aspect: aspect === "aggression" ? "protection" : "aggression" },
    ],
    seed: 7,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!result.ok) throw new Error(`Suit-Up failed: ${result.problems.join("; ")}`);
  return result.run;
}

/** Black Widow (Aggression) and Hulk (Protection): neither starts with Justice or Leadership. */
const RUN = runWithHero("08001a", "aggression", "10001a");

const agentOf = (run: EndeavorRun, id: AgentId = "A1"): EndeavorAgent => {
  const agent = run.agents.find((candidate) => candidate.id === id);
  if (!agent) throw new Error(`unreachable: ${id} is not seated`);
  return agent;
};

const withAgent = (run: EndeavorRun, id: AgentId, agent: EndeavorAgent): EndeavorRun => ({
  ...run,
  agents: run.agents.map((current) => (current.id === id ? agent : current)) as [EndeavorAgent, EndeavorAgent],
});

/** A1 holding enough XP to learn (the fixture does not grind for it) and one Justice Asset it may not deck yet. */
const JUSTICE = ASSET_POOL_ENTRIES.find(
  (entry) => entry.aspect === "justice" && entry.cardTier === "B" && entry.quantity > 0,
)!;
const JUSTICE_ASSET: OwnedAsset = { cardId: JUSTICE.cardId, cardTier: "B", source: "pool" };

function rich(run: EndeavorRun = RUN, xp = 5000): EndeavorRun {
  return withAgent(run, "A1", { ...agentOf(run), xp, generalAssets: [JUSTICE_ASSET] });
}

const learned = (run: EndeavorRun, aspect: PoolAspect = "justice", agent: AgentId = "A1"): EndeavorRun => {
  const outcome = learnAspect(run, agent, aspect, NOW);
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

describe("the check", () => {
  test("takes 2,500 XP for Justice or Leadership, and refuses the rest", () => {
    const run = rich();
    expect(learnCheck(run, "A1", "justice")).toMatchObject({ ok: true, cost: LEARN_ASPECT_COST });
    expect(learnCheck(run, "A1", "leadership")).toMatchObject({ ok: true, cost: LEARN_ASPECT_COST });
    for (const aspect of ["basic", "aggression", "protection"] as const) {
      const check = learnCheck(run, "A1", aspect);
      expect(check.ok).toBe(false);
      if (!check.ok) expect(check.problems[0]?.code).toBe("aspect_not_learnable");
    }
  });

  test("refuses an Aspect this Agent already unlocked", () => {
    const run = withAgent(rich(), "A1", {
      ...agentOf(RUN),
      xp: 5000,
      unlockedAspects: ["basic", "aggression", "justice"],
    });
    const check = learnCheck(run, "A1", "justice");
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.problems[0]?.code).toBe("aspect_already_unlocked");
  });

  test("refuses when the Agent cannot pay", () => {
    const run = rich(RUN, 2499);
    const justice = learnCheck(run, "A1", "justice");
    expect(justice.ok).toBe(false);
    if (!justice.ok) expect(justice.problems[0]?.code).toBe("not_enough_xp");
  });

  test("refuses while an Encounter is in progress", () => {
    const busy: EndeavorRun = {
      ...rich(),
      activeAttempt: {
        nodeId: "run-1/R-01/DZ-1/1",
        reality: 1,
        dz: 1,
        attempt: 1,
        scenarioId: "rhino",
        difficulty: "standard",
        modularSetIds: [],
        rewardModularSetIds: [],
        seed: 1,
        launchedAt: NOW,
      },
    };
    const check = learnCheck(busy, "A1", "justice");
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.problems[0]?.code).toBe("attempt_in_progress");
  });
});

describe("learning", () => {
  test("charges the Agent, unlocks the Aspect and moves 8 B, 5 A and 2 S from the Supply into General Assets", () => {
    const run = rich();
    const before = poolCopies(run.shared.assetPool);
    const next = learned(run);
    const agent = agentOf(next);

    expect(agent.xp).toBe(5000 - LEARN_ASPECT_COST);
    expect(agent.unlockedAspects).toContain("justice");
    expect(poolCopies(next.shared.assetPool)).toBe(before - 15);

    const taken = agent.generalAssets.slice(1); // the first one is the fixture's Justice B Asset
    expect(taken).toHaveLength(15);
    const byTier = (tier: CardTier) => taken.filter((asset) => asset.cardTier === tier);
    expect(byTier("B")).toHaveLength(8);
    expect(byTier("A")).toHaveLength(5);
    expect(byTier("S")).toHaveLength(2);
    // Every copy is the learned Aspect's and came out of the Supply.
    for (const asset of taken) {
      expect(asset.source).toBe("pool");
      const entry = ASSET_POOL_ENTRIES.find((candidate) => String(candidate.cardId) === String(asset.cardId))!;
      expect(entry.aspect).toBe("justice");
    }
  });

  test("draws one logged roll per card, in the pack's order, and replays from the same seed", () => {
    const run = rich();
    const next = learned(run);
    const purposes = next.shared.rolls.slice(run.shared.rolls.length).map((roll) => roll.purpose);
    expect(purposes).toEqual([
      ...Array.from({ length: 8 }, () => "learn-aspect:B"),
      ...Array.from({ length: 5 }, () => "learn-aspect:A"),
      ...Array.from({ length: 2 }, () => "learn-aspect:S"),
    ]);
    // The same run and seed pull the same pack.
    expect(learned(rich()).agents[0].generalAssets.slice(1)).toEqual(next.agents[0].generalAssets.slice(1));
  });

  test("leaves the other Agent and the deck alone", () => {
    const run = rich();
    const next = learned(run);
    expect(agentOf(next, "A2")).toEqual(agentOf(run, "A2"));
    expect(next.agents[0].deck).toEqual(run.agents[0].deck);
    expect(next.agents[0].deckAssets).toEqual(run.agents[0].deckAssets);
  });

  test("widens the deck gate: a Justice card refused before can be equipped after", () => {
    const run = rich();
    const refused = equipAsset(run, "A1", JUSTICE_ASSET, NOW);
    expect(refused.ok).toBe(false);
    const next = learned(run);
    const accepted = equipAsset(next, "A1", JUSTICE_ASSET, NOW);
    expect(accepted.ok).toBe(true);
  });

  test("falls down the Loot chain when a tier is empty, and still delivers the pack", () => {
    // Justice's B buckets hold copies, A and S do not: every A and S draw lands on B instead.
    const run = drain(rich(), "justice", ["A", "S"]);
    const next = learned(run);
    const taken = agentOf(next).generalAssets.slice(1);
    expect(taken).toHaveLength(15);
    expect(taken.every((asset) => asset.cardTier === "B")).toBe(true);
    // The learn event itself (its first-learn achievement payment trails it, ticket 21).
    expect([...next.history].reverse().find((candidate) => candidate.kind === "learn-aspect")?.result).not.toContain(
      "could not fill",
    );
  });

  test("charges even when the Supply cannot fill the pack, and records the shortfall", () => {
    const base = rich();
    const empty: EndeavorRun = { ...base, shared: { ...base.shared, assetPool: emptyAssetPool() } };
    const next = learned(empty);
    expect(agentOf(next).xp).toBe(5000 - LEARN_ASPECT_COST);
    expect(agentOf(next).generalAssets).toHaveLength(1); // only the fixture's own Justice Asset
    const event = [...next.history].reverse().find((candidate) => candidate.kind === "learn-aspect")!;
    expect(event.detail).toMatchObject({ aspect: "justice", cost: LEARN_ASPECT_COST, shortfall: 15 });
    expect(event.result).toContain("could not fill 15");
    expect(next.shared.rolls).toHaveLength(empty.shared.rolls.length);
  });

  test("records the price, the Aspect and the cards taken", () => {
    const next = learned(rich());
    const event = [...next.history].reverse().find((candidate) => candidate.kind === "learn-aspect")!;
    expect(event.kind).toBe("learn-aspect");
    expect(event.agent).toBe("A1");
    expect(event.result).toContain(`learned Justice for ${LEARN_ASPECT_COST} XP`);
    const detail = event.detail as { cards: readonly { cardTier: string | null; source: string }[]; shortfall: number };
    expect(detail.cards).toHaveLength(15);
    expect(detail.cards[0]).toMatchObject({ cardTier: "B", source: "pool" });
    expect(detail.shortfall).toBe(0);
  });

  test("is per Agent: A2 can still learn the Aspect A1 already paid for", () => {
    const once = learned(rich());
    const forBoth = withAgent(once, "A2", { ...agentOf(once, "A2"), xp: 5000 });
    expect(learnCheck(forBoth, "A2", "justice").ok).toBe(true);
    const next = learned(forBoth, "justice", "A2");
    expect(agentOf(next, "A2").unlockedAspects).toContain("justice");
    expect(agentOf(next, "A2").xp).toBe(2500);
    // A1's purchase is untouched by A2's.
    expect(agentOf(next, "A1")).toEqual(agentOf(once, "A1"));
  });
});
