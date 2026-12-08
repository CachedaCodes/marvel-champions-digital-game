import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  CHOICE_ROLL,
  POOL_ASPECTS,
  SHOP_COST,
  SHOP_TIERS,
  bucketKeyOf,
  bucketSupply,
  emptyAssetPool,
  fallbackChainOf,
  offeredBucketKeyOf,
  poolCopies,
  resolveShopChoice,
  restockShop,
  shopViewOf,
  suitUp,
  unrestockedShop,
  type AssetPool,
  type CardTier,
  type EndeavorRun,
  type PoolAspect,
} from "../index.js";

/**
 * The Helicarrier's public behaviour: three spaces, one Aspect Roll each, a quantity-weighted offer, the Agent's choice
 * on a 6 and the fallback chain. Restock is free and reserves nothing, so these tests also pin what it must *not* do:
 * spend XP, touch a bucket or draw when the screen is merely opened.
 */
const NOW = "2026-12-08T10:00:00.000Z";

function runWith(seed: number): EndeavorRun {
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

function withPool(run: EndeavorRun, pool: AssetPool): EndeavorRun {
  return { ...run, shared: { ...run.shared, assetPool: pool } };
}

/** `tiers` emptied for `aspect`: those buckets offer nothing (the rest of the pool is untouched). */
function drained(pool: AssetPool, aspect: PoolAspect, ...tiers: readonly CardTier[]): AssetPool {
  const supplies = { ...pool.supplies };
  for (const entry of ASSET_POOL_ENTRIES) {
    if (entry.aspect === aspect && tiers.includes(entry.cardTier)) supplies[bucketKeyOf(entry)] = 0;
  }
  return { supplies };
}

const xpOf = (run: EndeavorRun): readonly number[] => run.agents.map((agent) => agent.xp);

/** The first seed whose first Aspect Roll (Tier B) is a 6, so the "Your choice" path is reproducible. */
function seedRollingSixOnB(): EndeavorRun {
  for (let seed = 1; seed <= 500; seed += 1) {
    const restocked = restockShop(runWith(seed));
    if (restocked.shared.rolls[0]?.value === CHOICE_ROLL) return restocked;
  }
  throw new Error("unreachable: some seed in 1..500 rolls a 6 first");
}

describe("the Helicarrier shop", () => {
  test("always has one Tier-B, one Tier-A and one Tier-S space, unrestocked on a new run, with its cost", () => {
    const view = shopViewOf(runWith(7));
    expect(SHOP_TIERS).toEqual(["B", "A", "S"]);
    expect(SHOP_COST).toEqual({ B: 250, A: 500, S: 1000 });
    expect(view.spaces.map((space) => space.tier)).toEqual(["B", "A", "S"]);
    expect(view.spaces.map((space) => space.cost)).toEqual([250, 500, 1000]);
    expect(view.spaces.map((space) => space.state)).toEqual(["unrestocked", "unrestocked", "unrestocked"]);
    expect(unrestockedShop().spaces.B).toEqual({ tier: "B", state: "unrestocked" });
  });

  test("a restock rolls B, A and S in that order and logs every draw with its sequence, purpose and result", () => {
    const restocked = restockShop(runWith(7));
    const { rolls } = restocked.shared;
    expect(rolls.filter((roll) => roll.purpose.startsWith("restock:aspect:")).map((roll) => roll.purpose)).toEqual([
      "restock:aspect:B",
      "restock:aspect:A",
      "restock:aspect:S",
    ]);
    expect(rolls.map((roll) => roll.n)).toEqual(rolls.map((_, index) => index + 1));
    for (const roll of rolls) {
      expect(roll.value, roll.purpose).toBeGreaterThanOrEqual(0);
      expect(roll.result.length, roll.purpose).toBeGreaterThan(0);
    }
    // A space that rolled an Aspect draws one offer after its roll; a 6 draws nothing until the Agent answers.
    const offered = SHOP_TIERS.filter((tier) => restocked.shared.shop.spaces[tier].state === "offered");
    expect(rolls).toHaveLength(3 + offered.length);
    expect(restocked.shared.rng.draws).toBe(rolls.length);
  });

  test("fills each offered space from the Aspect its roll named", () => {
    const restocked = restockShop(runWith(7));
    for (const tier of SHOP_TIERS) {
      const space = restocked.shared.shop.spaces[tier];
      const face = restocked.shared.rolls.find((roll) => roll.purpose === `restock:aspect:${tier}`)?.value ?? 0;
      if (face === CHOICE_ROLL) {
        expect(space.state).toBe("unresolved");
        continue;
      }
      const aspect = POOL_ASPECTS[face - 1];
      expect(aspect, tier).toBeDefined();
      if (space.state === "empty") {
        expect(space.aspect).toBe(aspect);
        continue;
      }
      expect(space.state).toBe("offered");
      if (space.state !== "offered") continue;
      expect(space.aspect).toBe(aspect);
      // The pool is untouched, so nothing has fallen down the chain yet: the card's tier is the space's.
      expect(space.cardTier).toBe(tier);
    }
  });

  test("a fixed seed gives a known shop, roll by roll", () => {
    const { shop, rolls, rng } = restockShop(runWith(7)).shared;
    expect(shop.spaces.B).toEqual({
      tier: "B",
      state: "offered",
      aspect: "justice",
      cardId: cardId("18029"),
      cardTier: "B",
    });
    expect(shop.spaces.A).toEqual({
      tier: "A",
      state: "offered",
      aspect: "leadership",
      cardId: cardId("21055"),
      cardTier: "A",
    });
    expect(shop.spaces.S).toEqual({
      tier: "S",
      state: "offered",
      aspect: "aggression",
      cardId: cardId("16046"),
      cardTier: "S",
    });
    expect(rolls.map((roll) => [roll.n, roll.purpose, roll.value, roll.result])).toEqual([
      [1, "restock:aspect:B", 5, "Justice"],
      [2, "restock:offer:B", 24, "Pivotal Moment (justice B)"],
      [3, "restock:aspect:A", 3, "Leadership"],
      [4, "restock:offer:A", 38, "Summoning Spell (leadership A)"],
      [5, "restock:aspect:S", 4, "Aggression"],
      [6, "restock:offer:S", 13, "Hand Cannon (aggression S)"],
    ]);
    expect(rng).toEqual({ value: 2399460293, draws: 6 });
  });

  test("is deterministic, and leaves the run it was handed untouched", () => {
    const run = runWith(7);
    const before = structuredClone(run);
    const first = restockShop(run);
    const second = restockShop(run);
    expect(first.shared.shop).toEqual(second.shared.shop);
    expect(first.shared.rng).toEqual(second.shared.rng);
    expect(first.shared.rolls).toEqual(second.shared.rolls);
    // A restock returns a new record; nothing in the one it was given moved.
    expect(run).toEqual(before);
  });

  test("reserves nothing: restock changes no bucket and no Agent's XP", () => {
    const run = runWith(7);
    const restocked = restockShop(run);
    expect(restocked.shared.assetPool).toEqual(run.shared.assetPool);
    expect(poolCopies(restocked.shared.assetPool)).toBe(640);
    expect(xpOf(restocked)).toEqual(xpOf(run));
  });

  test("opening the Helicarrier neither rerolls offers nor draws from the run's stream", () => {
    const restocked = restockShop(runWith(7));
    const rngBefore = { ...restocked.shared.rng };
    const rollsBefore = restocked.shared.rolls;
    const first = shopViewOf(restocked);
    const second = shopViewOf(restocked);
    expect(first).toEqual(second);
    // Snapshots, not the same object compared with itself: a read that advanced the stream would fail here.
    expect(restocked.shared.rng).toEqual(rngBefore);
    expect(restocked.shared.rolls).toBe(rollsBefore);
    expect(restocked.shared.rng.draws).toBe(rollsBefore.length);
  });

  test("leaves a rolled 6 unresolved until the Agent chooses, then draws from the chosen Aspect", () => {
    const run = seedRollingSixOnB();
    expect(run.shared.shop.spaces.B.state).toBe("unresolved");
    expect(run.shared.rolls[0]?.result).toBe("Your choice");
    const rollsBefore = run.shared.rolls.length;

    const resolved = resolveShopChoice(run, "B", "justice");
    if (!resolved.ok) throw new Error(resolved.problems.join("; "));
    const space = resolved.run.shared.shop.spaces.B;
    expect(space.state).toBe("offered");
    if (space.state !== "offered") return;
    expect(space.aspect).toBe("justice");
    expect(space.cardTier).toBe("B");
    expect(resolved.run.shared.rolls).toHaveLength(rollsBefore + 1);
    expect(resolved.run.shared.rolls.at(-1)?.purpose).toBe("restock:offer:B");
  });

  test("refuses to resolve a space that is not waiting for a choice, and an Aspect the pool does not have", () => {
    const run = runWith(7);
    const notUnresolved = resolveShopChoice(run, "B", "justice");
    expect(notUnresolved.ok).toBe(false);
    if (notUnresolved.ok) return;
    expect(notUnresolved.problems[0]).toContain("unrestocked");

    const notAnAspect = resolveShopChoice(seedRollingSixOnB(), "B", "pool" as PoolAspect);
    expect(notAnAspect.ok).toBe(false);
  });

  test("falls down the tier chain: S to A, A to B, B to C", () => {
    expect(fallbackChainOf("S")).toEqual(["S", "A", "B", "C"]);
    expect(fallbackChainOf("A")).toEqual(["A", "B", "C"]);
    expect(fallbackChainOf("B")).toEqual(["B", "C"]);
    expect(fallbackChainOf("C")).toEqual(["C"]);

    // Every S bucket drained: an S space must still be offered, from below S — never from S.
    const allS = POOL_ASPECTS.reduce((pool, aspect) => drained(pool, aspect, "S"), runWith(7).shared.assetPool);
    const restocked = restockShop(withPool(runWith(7), allS));
    const space = restocked.shared.shop.spaces.S;
    expect(space.state).toBe("offered");
    if (space.state !== "offered") return;
    expect(space.cardTier).not.toBe("S");
    const entry = ASSET_POOL_ENTRIES.find((candidate) => candidate.cardId === space.cardId);
    expect(entry?.aspect).toBe(space.aspect);
    expect(entry?.cardTier).toBe(space.cardTier);
  });

  test("an offer's bucket is the card's own tier, so a purchase can take its copy (ticket 04's seam)", () => {
    const allS = POOL_ASPECTS.reduce((pool, aspect) => drained(pool, aspect, "S"), runWith(7).shared.assetPool);
    const restocked = restockShop(withPool(runWith(7), allS));
    const space = restocked.shared.shop.spaces.S;
    if (space.state !== "offered") throw new Error("unreachable: the chain falls below S");
    const key = offeredBucketKeyOf(space);
    expect(key).toBe(`${space.aspect}:${space.cardTier}:${space.cardId}`);
    // The key names a bucket that really holds the copy: a space-tier key would read zero here.
    expect(bucketSupply(restocked.shared.assetPool, key as NonNullable<typeof key>)).toBeGreaterThan(0);
    expect(offeredBucketKeyOf({ tier: "S", state: "unrestocked" })).toBeNull();
  });

  test("shows a space empty rather than paying XP when the whole chain is drained", () => {
    const restocked = restockShop(withPool(runWith(7), emptyAssetPool()));
    for (const tier of SHOP_TIERS) {
      // A 6 still waits for the Agent; every named Aspect leaves the space empty.
      expect(["empty", "unresolved"]).toContain(restocked.shared.shop.spaces[tier].state);
    }
    // Only the three Aspect Rolls drew: nothing was offered, so nothing was drawn for an offer.
    expect(restocked.shared.rolls).toHaveLength(3);
    expect(xpOf(restocked)).toEqual([0, 0]);
  });

  test("offers a card printed in the space's own bucket while that bucket has copies", () => {
    const restocked = restockShop(runWith(7));
    for (const tier of SHOP_TIERS) {
      const space = restocked.shared.shop.spaces[tier];
      expect(space.state).toBe("offered");
      if (space.state !== "offered") continue;
      const printed = ASSET_POOL_ENTRIES.filter(
        (entry) => entry.aspect === space.aspect && entry.cardTier === tier,
      ).map((entry) => String(entry.cardId));
      expect(printed, `${tier} space`).toContain(String(space.cardId));
    }
  });

  test("a draw over a single remaining copy still advances the stream exactly once", () => {
    // One copy in the whole pool, in the Aspect the Agent is about to choose: the offer draw has no choice to make, and
    // the engine's own `nextInt` would short-circuit here. The stream must move anyway, or the log and the RNG diverge.
    const only = ASSET_POOL_ENTRIES.find((entry) => entry.aspect === "justice" && entry.cardTier === "B");
    if (!only) throw new Error("unreachable: Justice B prints cards");
    const pool: AssetPool = { supplies: { ...emptyAssetPool().supplies, [bucketKeyOf(only)]: 1 } };
    const run = withPool(seedRollingSixOnB(), pool);
    const rollsBefore = run.shared.rolls.length;
    const drawsBefore = run.shared.rng.draws;

    const resolved = resolveShopChoice(run, "B", "justice");
    if (!resolved.ok) throw new Error(resolved.problems.join("; "));
    expect(resolved.run.shared.rolls).toHaveLength(rollsBefore + 1);
    expect(resolved.run.shared.rng.draws).toBe(drawsBefore + 1);
    expect(resolved.run.shared.rng.draws).toBe(resolved.run.shared.rolls.length);
    const space = resolved.run.shared.shop.spaces.B;
    expect(space.state).toBe("offered");
    if (space.state !== "offered") return;
    expect(space.cardId).toBe(only.cardId);
  });
});
