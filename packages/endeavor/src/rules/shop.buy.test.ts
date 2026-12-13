import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  SHOP_COST,
  bucketKeyOf,
  bucketSupply,
  buyOffer,
  emptyAssetPool,
  suitUp,
  type AssetPool,
  type EndeavorAgent,
  type EndeavorRun,
  type PoolEntry,
  type ShopSpace,
  type ShopTier,
} from "../index.js";

/**
 * Buying an offer: the copy leaves the card's own bucket, the price leaves the buyer's XP, the Asset joins General
 * Assets, the space reads `sold`, and one run event says so. Every refusal leaves the run exactly as it was.
 */
const NOW = "2026-12-08T10:00:00.000Z";

const RUN: EndeavorRun = (() => {
  const result = suitUp({
    agents: [
      { hero: cardId("08001a"), aspect: "aggression" },
      { hero: cardId("10001a"), aspect: "protection" },
    ],
    seed: 7,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });
  if (!result.ok) throw new Error(`Suit-Up failed: ${result.problems.join("; ")}`);
  return result.run;
})();

const agentOf = (run: EndeavorRun, id: "A1" | "A2" = "A1"): EndeavorAgent =>
  run.agents.find((agent) => agent.id === id)!;

const withXp = (run: EndeavorRun, xp: number): EndeavorRun => ({
  ...run,
  agents: [{ ...run.agents[0], xp }, run.agents[1]] as [EndeavorAgent, EndeavorAgent],
});

const offering = (run: EndeavorRun, space: ShopSpace): EndeavorRun => ({
  ...run,
  shared: { ...run.shared, shop: { spaces: { ...run.shared.shop.spaces, [space.tier]: space } } },
});

const withPool = (run: EndeavorRun, pool: AssetPool): EndeavorRun => ({
  ...run,
  shared: { ...run.shared, assetPool: pool },
});

const offerOf = (tier: ShopTier, entry: PoolEntry, cardTier = entry.cardTier): ShopSpace => ({
  tier,
  state: "offered",
  aspect: entry.aspect,
  cardId: entry.cardId,
  cardTier,
});

const BASIC = ASSET_POOL_ENTRIES.find(
  (entry) => entry.aspect === "basic" && entry.cardTier === "C" && entry.quantity > 0,
)!;
const PROTECTION = ASSET_POOL_ENTRIES.find(
  (entry) => entry.aspect === "protection" && entry.cardTier === "B" && entry.quantity > 0,
)!;
const AGGRESSION_A = ASSET_POOL_ENTRIES.find(
  (entry) => entry.aspect === "aggression" && entry.cardTier === "A" && entry.quantity > 0,
)!;

const bucketOf = (entry: PoolEntry): ReturnType<typeof bucketKeyOf> => bucketKeyOf(entry);

const codesOf = (outcome: { ok: boolean; problems?: readonly { code: string }[] }): readonly string[] =>
  outcome.ok ? [] : (outcome.problems ?? []).map((problem) => problem.code);

describe("buying an offer", () => {
  test("charges what the space costs: 250 for B, 500 for A, 1,000 for S", () => {
    for (const tier of ["B", "A", "S"] as const) {
      const run = withXp(offering(RUN, offerOf(tier, BASIC)), 1000);
      const outcome = buyOffer(run, { agent: "A1", tier, at: NOW });
      expect(outcome.ok, tier).toBe(true);
      if (!outcome.ok) continue;
      expect(agentOf(outcome.run).xp).toBe(1000 - SHOP_COST[tier]);
    }
  });

  test("takes one copy of the card, adds the Asset, reads Sold and appends the purchase event", () => {
    const run = withXp(offering(RUN, offerOf("B", BASIC)), 1000);
    const key = bucketOf(BASIC);
    const before = bucketSupply(run.shared.assetPool, key);
    const hulkBefore = agentOf(run, "A2");

    const outcome = buyOffer(run, { agent: "A1", tier: "B", at: NOW });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    expect(bucketSupply(outcome.run.shared.assetPool, key)).toBe(before - 1);
    expect(outcome.run.shared.shop.spaces.B).toEqual({ tier: "B", state: "sold" });
    expect(agentOf(outcome.run).generalAssets).toEqual([
      { cardId: BASIC.cardId, cardTier: BASIC.cardTier, source: "pool" },
    ]);
    expect(agentOf(outcome.run, "A2")).toEqual(hulkBefore);
    // The first purchase also completes its Solo Operations line (ticket 21): its L-3 Drop queues for the next
    // Aftermath, recorded right after the purchase event.
    expect(outcome.run.history.map((event) => event.kind)).toEqual(["purchase", "achievement"]);
    expect(outcome.run.history[0]).toMatchObject({
      n: 1,
      at: NOW,
      kind: "purchase",
      agent: "A1",
      detail: { bucket: key, cost: SHOP_COST.B },
    });
    expect(outcome.run.history[0]?.result).toContain(BASIC.printedName);
    // A purchase is a decision, not a roll: the seed and the roll log stand still (the same objects, unchanged).
    expect(outcome.run.shared.rng).toBe(run.shared.rng);
    expect(outcome.run.shared.rolls).toBe(run.shared.rolls);
  });

  test("takes from the card's own tier when the space's tier fell: an S space selling an A card deducts the A bucket", () => {
    const run = withXp(offering(RUN, offerOf("S", AGGRESSION_A, "A")), 5000);
    const key = bucketOf(AGGRESSION_A);
    const before = bucketSupply(run.shared.assetPool, key);
    const outcome = buyOffer(run, { agent: "A1", tier: "S", at: NOW });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(bucketSupply(outcome.run.shared.assetPool, key)).toBe(before - 1);
    expect(agentOf(outcome.run).generalAssets[0]).toEqual({
      cardId: AGGRESSION_A.cardId,
      cardTier: "A",
      source: "pool",
    });
  });

  test("refuses a space that is not holding an offer, and writes nothing", () => {
    const spaces: readonly ShopSpace[] = [
      { tier: "B", state: "unrestocked" },
      { tier: "B", state: "unresolved" },
      { tier: "B", state: "sold" },
      { tier: "B", state: "empty", aspect: "basic" },
    ];
    for (const space of spaces) {
      const run = withXp(offering(RUN, space), 5000);
      const outcome = buyOffer(run, { agent: "A1", tier: "B", at: NOW });
      expect(codesOf(outcome), space.state).toEqual(["space_not_offered"]);
      expect("run" in outcome).toBe(false);
    }
  });

  test("refuses when another space drew and sold the last copy", () => {
    const key = bucketOf(BASIC);
    const supplies = { ...emptyAssetPool().supplies, [key]: 0 };
    const run = withXp(withPool(offering(RUN, offerOf("B", BASIC)), { supplies }), 5000);
    const outcome = buyOffer(run, { agent: "A1", tier: "B", at: NOW });
    expect(codesOf(outcome)).toEqual(["pool_exhausted"]);
    expect("run" in outcome).toBe(false);
  });

  test("two spaces offering the same last copy: the first purchase takes it, the second is refused", () => {
    const key = bucketOf(BASIC);
    const supplies = { ...emptyAssetPool().supplies, [key]: 1 };
    let run = withPool(RUN, { supplies });
    run = withXp(run, 5000);
    run = offering(run, offerOf("B", BASIC));
    run = offering(run, offerOf("S", BASIC));

    const first = buyOffer(run, { agent: "A1", tier: "B", at: NOW });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = buyOffer(first.run, { agent: "A1", tier: "S", at: NOW });
    expect(codesOf(second)).toEqual(["pool_exhausted"]);
    expect("run" in second).toBe(false);
    expect(bucketSupply(first.run.shared.assetPool, key)).toBe(0);
  });

  test("refuses when the Agent cannot pay", () => {
    const run = withXp(offering(RUN, offerOf("A", BASIC)), 499);
    const outcome = buyOffer(run, { agent: "A1", tier: "A", at: NOW });
    expect(codesOf(outcome)).toEqual(["not_enough_xp"]);
    expect("run" in outcome).toBe(false);
    // Nothing left the pool, and the space still holds its offer.
    expect(outcome).not.toHaveProperty("run");
    expect(run.shared.shop.spaces.A.state).toBe("offered");
    expect(agentOf(run).xp).toBe(499);
  });

  test("refuses an Aspect the Agent has not unlocked", () => {
    // Black Widow started Aggression: Basic and Aggression are unlocked, Protection is not.
    const run = withXp(offering(RUN, offerOf("B", PROTECTION)), 5000);
    const outcome = buyOffer(run, { agent: "A1", tier: "B", at: NOW });
    expect(codesOf(outcome)).toEqual(["aspect_not_unlocked"]);
    expect("run" in outcome).toBe(false);
  });

  test("one Agent's purchase never spends the other's XP or moves the other's Assets", () => {
    // A1 has the XP; A2 has none and owns nothing out of the deck.
    const both = withXp(offering(RUN, offerOf("B", BASIC)), 1000);
    const outcome = buyOffer(both, { agent: "A1", tier: "B", at: NOW });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(agentOf(outcome.run, "A1").xp).toBe(750);
    expect(agentOf(outcome.run, "A2").xp).toBe(0);
    expect(agentOf(outcome.run, "A2").generalAssets).toEqual([]);
    expect(outcome.run.history.every((event) => event.agent === "A1")).toBe(true);
  });
});
