import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  bucketKeyOf,
  bucketSupply,
  countedCardsOf,
  deckOf,
  sellAsset,
  sellPriceOf,
  sellValueOf,
  suitUp,
  takeFromBucket,
  type AgentId,
  type EndeavorAgent,
  type EndeavorRun,
  type OwnedAsset,
  type PoolEntry,
  type StartingAspect,
} from "../index.js";

/**
 * Selling (ticket 10): the rulebook's flat price, the copy back in its own bucket, and the refusals — a copy the Supply
 * never held, a deck the sale would break, and an Asset that is not the Agent's.
 */
const NOW = "2026-12-10T10:00:00.000Z";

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

const assetOf = (entry: PoolEntry, source: OwnedAsset["source"] = "pool"): OwnedAsset => ({
  cardId: entry.cardId,
  cardTier: entry.cardTier,
  source,
});

/** The run with one Asset dealt into A1's General Assets and one copy taken out of the Supply, so a sale can return it. */
function heldInGeneral(entry: PoolEntry): { readonly run: EndeavorRun; readonly asset: OwnedAsset } {
  const asset = assetOf(entry);
  const dealt = withAgent(RUN, "A1", { ...agentOf(RUN), generalAssets: [asset], xp: 0 });
  const run = { ...dealt, shared: { ...dealt.shared, assetPool: takeFromBucket(dealt.shared.assetPool, entry) } };
  return { run, asset };
}

/** A Basic Tier-C card the package did not deal, so adding one copy is always legal to build with. */
function spareBasic(): PoolEntry {
  const owned = new Set(agentOf(RUN).deckAssets.map((asset) => String(asset.cardId)));
  const entry = ASSET_POOL_ENTRIES.find(
    (candidate) =>
      candidate.aspect === "basic" &&
      candidate.cardTier === "C" &&
      candidate.quantity > 0 &&
      !owned.has(String(candidate.cardId)),
  );
  if (!entry) throw new Error("unreachable: the pool holds a Basic Tier-C card outside the package");
  return entry;
}

const sold = (run: EndeavorRun, asset: OwnedAsset, agent: AgentId = "A1"): EndeavorRun => {
  const outcome = sellAsset(run, agent, asset, NOW);
  if (!outcome.ok) throw new Error(outcome.problems.map((problem) => problem.message).join("; "));
  return outcome.run;
};

const refusalOf = (run: EndeavorRun, asset: OwnedAsset, agent: AgentId = "A1") => {
  const outcome = sellAsset(run, agent, asset, NOW);
  if (outcome.ok) throw new Error("expected the sale to be refused");
  return outcome.problems;
};

describe("the sale price", () => {
  test("is 50 XP for a Basic card and 100 XP for every other Aspect, whatever the Card Tier", () => {
    const basicS = ASSET_POOL_ENTRIES.find((entry) => entry.aspect === "basic" && entry.cardTier === "S")!;
    const basicC = ASSET_POOL_ENTRIES.find((entry) => entry.aspect === "basic" && entry.cardTier === "C")!;
    const justiceB = ASSET_POOL_ENTRIES.find((entry) => entry.aspect === "justice" && entry.cardTier === "B")!;
    const protectionA = ASSET_POOL_ENTRIES.find((entry) => entry.aspect === "protection" && entry.cardTier === "A")!;
    expect(sellValueOf(basicS)).toBe(50);
    expect(sellValueOf(basicC)).toBe(50);
    expect(sellValueOf(justiceB)).toBe(100);
    expect(sellValueOf(protectionA)).toBe(100);
  });

  test("is null for a copy the Supply never held", () => {
    expect(sellPriceOf({ cardId: cardId("01087"), cardTier: null, source: "package" })).toBeNull();
    expect(sellPriceOf({ cardId: cardId("21183"), cardTier: null, source: "shawarma" })).toBeNull();
  });
});

describe("selling", () => {
  test("takes the copy out of General Assets, returns it to its own bucket and pays the Agent", () => {
    const entry = spareBasic();
    const { run, asset } = heldInGeneral(entry);
    const before = bucketSupply(run.shared.assetPool, bucketKeyOf(entry));
    const next = sold(run, asset);

    expect(agentOf(next).xp).toBe(50);
    expect(agentOf(next).generalAssets).toHaveLength(0);
    expect(bucketSupply(next.shared.assetPool, bucketKeyOf(entry))).toBe(before + 1);
  });

  test("sells a copy out of the deck while the deck stays legal", () => {
    const entry = spareBasic();
    const asset = assetOf(entry);
    const agent = agentOf(RUN);
    const fourOne: EndeavorAgent = { ...agent, deckAssets: [...agent.deckAssets, asset] };
    const run = withAgent(RUN, "A1", { ...fourOne, deck: deckOf(fourOne, []) });
    expect(countedCardsOf(agentOf(run).deck)).toBe(41);

    const next = sold(run, asset);
    expect(agentOf(next).deckAssets).toHaveLength(agent.deckAssets.length);
    expect(countedCardsOf(agentOf(next).deck)).toBe(40);
    expect(agentOf(next).xp).toBe(50);
  });

  test("refuses a deck sale that would leave 39 counted cards", () => {
    const entry = spareBasic();
    const asset = assetOf(entry);
    const agent = agentOf(RUN);
    // Swap one package card for the bought one: the deck stays at 40, so selling it is the move that breaks it.
    const trimmed: EndeavorAgent = { ...agent, deckAssets: [...agent.deckAssets.slice(1), asset] };
    const run = withAgent(RUN, "A1", { ...trimmed, deck: deckOf(trimmed, []) });
    expect(countedCardsOf(agentOf(run).deck)).toBe(40);

    expect(refusalOf(run, asset).map((problem) => problem.code)).toContain("deck_too_small");
  });

  test("refuses a starter-package copy and a Shawarma copy, saying why", () => {
    const pack: OwnedAsset = { cardId: cardId("01087"), cardTier: null, source: "package" };
    const shawarma: OwnedAsset = { cardId: cardId("21183"), cardTier: null, source: "shawarma" };
    const agent = agentOf(RUN);
    const run = withAgent(RUN, "A1", { ...agent, generalAssets: [pack, shawarma] });

    const packProblems = refusalOf(run, pack);
    expect(packProblems[0]?.code).toBe("asset_not_sellable");
    expect(packProblems[0]?.message).toContain("starter-package");
    const shawarmaProblems = refusalOf(run, shawarma);
    expect(shawarmaProblems[0]?.code).toBe("asset_not_sellable");
  });

  test("refuses an Asset that belongs to the other Agent, and writes nothing", () => {
    const entry = spareBasic();
    const { run, asset } = heldInGeneral(entry);
    const before = { xp: agentOf(run, "A2").xp, pool: bucketSupply(run.shared.assetPool, bucketKeyOf(entry)) };

    const problems = refusalOf(run, asset, "A2");
    expect(problems[0]?.code).toBe("asset_not_owned");
    expect(agentOf(run, "A2").xp).toBe(before.xp);
    expect(bucketSupply(run.shared.assetPool, bucketKeyOf(entry))).toBe(before.pool);
    expect(run.history).toHaveLength(RUN.history.length);
  });

  test("never pushes a bucket above the quantity page 14 prints", () => {
    const entry = spareBasic();
    const asset = assetOf(entry);
    const agent = agentOf(RUN);
    // The fixture's copy was never taken out, so the bucket is already full.
    const run = withAgent(RUN, "A1", { ...agent, generalAssets: [asset] });
    const next = sold(run, asset);
    expect(bucketSupply(next.shared.assetPool, bucketKeyOf(entry))).toBe(entry.quantity);
  });

  test("records one sell event with the card, its source and the XP", () => {
    const entry = spareBasic();
    const { run, asset } = heldInGeneral(entry);
    const next = sold(run, asset);
    const event = next.history[next.history.length - 1]!;
    expect(event.kind).toBe("sell");
    expect(event.agent).toBe("A1");
    expect(event.result).toBe(`Agent 1 sold ${entry.printedName} for 50 XP.`);
    expect(event.detail).toMatchObject({ cardId: entry.cardId, cardTier: "C", source: "pool", xp: 50 });
  });
});
