import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  CHOICE_ROLL,
  POOL_ASPECTS,
  SHOP_COST,
  SHOP_TIERS,
  bucketKeyOf,
  emptyAssetPool,
  fallbackChainOf,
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

/** `tier` and every tier below it emptied for `aspect`: the chain has nothing to fall to. */
function drained(pool: AssetPool, aspect: PoolAspect, ...tiers: readonly CardTier[]): AssetPool {
  const supplies = { ...pool.supplies };
  for (const entry of ASSET_POOL_ENTRIES) {
    if (entry.aspect === aspect && tiers.includes(entry.cardTier)) supplies[bucketKeyOf(entry)] = 0;
  }
  return { supplies };
}

const xpOf = (run: EndeavorRun): readonly number[] => run.agents.map((agent) => agent.xp);

/** The first seed whose first Aspect Roll (Tier B) is a 6, so the "Your choice" path is reproducible. */
function seedRollingSixOnB(): { run: EndeavorRun; seed: number } {
  for (let seed = 1; seed <= 500; seed += 1) {
    const restocked = restockShop(runWith(seed));
    if (!restocked.ok) throw new Error("unreachable");
    if (restocked.run.shared.rolls[0]?.value === CHOICE_ROLL) return { run: restocked.run, seed };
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
    if (!restocked.ok) throw new Error(restocked.problems.join("; "));
    const { rolls } = restocked.run.shared;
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
    const offered = SHOP_TIERS.filter((tier) => restocked.run.shared.shop.spaces[tier].state === "offered");
    expect(rolls).toHaveLength(3 + offered.length);
    expect(restocked.run.shared.rng.draws).toBe(rolls.length);
  });

  test("fills each offered space from the Aspect its roll named", () => {
    const restocked = restockShop(runWith(7));
    if (!restocked.ok) throw new Error(restocked.problems.join("; "));
    for (const tier of SHOP_TIERS) {
      const space = restocked.run.shared.shop.spaces[tier];
      const face = restocked.run.shared.rolls.find((roll) => roll.purpose === `restock:aspect:${tier}`)?.value ?? 0;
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
    }
  });

  test("a fixed seed gives a known shop, roll by roll", () => {
    const restocked = restockShop(runWith(7));
    if (!restocked.ok) throw new Error(restocked.problems.join("; "));
    const { shop, rolls, rng } = restocked.run.shared;
    expect(shop.spaces.B).toEqual({ tier: "B", state: "offered", aspect: "justice", cardId: cardId("18029") });
    expect(shop.spaces.A).toEqual({
      tier: "A",
      state: "offered",
      aspect: "leadership",
      cardId: cardId("21055"),
    });
    expect(shop.spaces.S).toEqual({ tier: "S", state: "offered", aspect: "aggression", cardId: cardId("16046") });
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

  test("is deterministic: the same run restocked twice gives the same shop, RNG and log", () => {
    const run = runWith(7);
    const first = restockShop(run);
    const second = restockShop(run);
    if (!first.ok || !second.ok) throw new Error("unreachable");
    expect(first.run.shared.shop).toEqual(second.run.shared.shop);
    expect(first.run.shared.rng).toEqual(second.run.shared.rng);
    expect(first.run.shared.rolls).toEqual(second.run.shared.rolls);
    // And it did not touch the run it was handed.
    expect(run.shared.shop.spaces.B.state).toBe("unrestocked");
    expect(run.shared.rolls).toEqual([]);
  });

  test("reserves nothing: restock changes no bucket and no Agent's XP", () => {
    const run = runWith(7);
    const restocked = restockShop(run);
    if (!restocked.ok) throw new Error("unreachable");
    expect(restocked.run.shared.assetPool).toEqual(run.shared.assetPool);
    expect(poolCopies(restocked.run.shared.assetPool)).toBe(640);
    expect(xpOf(restocked.run)).toEqual(xpOf(run));
  });

  test("opening the Helicarrier neither rerolls offers nor draws from the run's stream", () => {
    const restocked = restockShop(runWith(7));
    if (!restocked.ok) throw new Error("unreachable");
    const before = restocked.run.shared;
    const first = shopViewOf(restocked.run);
    const second = shopViewOf(restocked.run);
    expect(first).toEqual(second);
    expect(restocked.run.shared).toBe(before);
    expect(restocked.run.shared.rng).toEqual(before.rng);
  });

  test("leaves a rolled 6 unresolved until the Agent chooses, then draws from the chosen Aspect", () => {
    const { run } = seedRollingSixOnB();
    expect(run.shared.shop.spaces.B.state).toBe("unresolved");
    expect(run.shared.rolls[0]?.result).toBe("Your choice");
    const rollsBefore = run.shared.rolls.length;

    const resolved = resolveShopChoice(run, "B", "justice");
    if (!resolved.ok) throw new Error(resolved.problems.join("; "));
    const space = resolved.run.shared.shop.spaces.B;
    expect(space.state).toBe("offered");
    if (space.state !== "offered") return;
    expect(space.aspect).toBe("justice");
    // The chosen Aspect's bucket is where the card came from, and one draw picked it.
    expect(resolved.run.shared.rolls).toHaveLength(rollsBefore + 1);
    expect(resolved.run.shared.rolls.at(-1)?.purpose).toBe("restock:offer:B");
  });

  test("refuses to resolve a space that is not waiting for a choice, and an Aspect the pool does not have", () => {
    const run = runWith(7);
    const notUnresolved = resolveShopChoice(run, "B", "justice");
    expect(notUnresolved.ok).toBe(false);
    if (notUnresolved.ok) return;
    expect(notUnresolved.problems[0]).toContain("unrestocked");

    const { run: waiting } = seedRollingSixOnB();
    const notAnAspect = resolveShopChoice(waiting, "B", "pool" as PoolAspect);
    expect(notAnAspect.ok).toBe(false);
  });

  test("falls down the tier chain: S to A, A to B, B to C", () => {
    expect(fallbackChainOf("S")).toEqual(["S", "A", "B", "C"]);
    expect(fallbackChainOf("A")).toEqual(["A", "B", "C"]);
    expect(fallbackChainOf("B")).toEqual(["B", "C"]);
    expect(fallbackChainOf("C")).toEqual(["C"]);

    // Every S bucket drained: an S space must still be offered, from below S — never from S.
    const allS = POOL_ASPECTS.reduce((pool, aspect) => drained(pool, aspect, "S"), printedPoolOf(runWith(7)));
    const restocked = restockShop(withPool(runWith(7), allS));
    if (!restocked.ok) throw new Error("unreachable");
    const space = restocked.run.shared.shop.spaces.S;
    expect(space.state).toBe("offered");
    if (space.state !== "offered") return;
    const entry = ASSET_POOL_ENTRIES.find((candidate) => candidate.cardId === space.cardId);
    expect(entry?.aspect).toBe(space.aspect);
    expect(entry?.cardTier).not.toBe("S");
  });

  test("shows a space empty rather than paying XP when the whole chain is drained", () => {
    const restocked = restockShop(withPool(runWith(7), emptyAssetPool()));
    if (!restocked.ok) throw new Error("unreachable");
    for (const tier of SHOP_TIERS) {
      // A 6 still waits for the Agent; every named Aspect leaves the space empty.
      expect(["empty", "unresolved"]).toContain(restocked.run.shared.shop.spaces[tier].state);
    }
    // Only the three Aspect Rolls drew: nothing was offered, so nothing was drawn for an offer.
    expect(restocked.run.shared.rolls).toHaveLength(3);
    expect(xpOf(restocked.run)).toEqual([0, 0]);
  });

  test("offers a card printed in the space's own bucket while that bucket has copies", () => {
    const restocked = restockShop(runWith(7));
    if (!restocked.ok) throw new Error("unreachable");
    for (const tier of SHOP_TIERS) {
      const space = restocked.run.shared.shop.spaces[tier];
      expect(space.state).toBe("offered");
      if (space.state !== "offered") continue;
      const printed = ASSET_POOL_ENTRIES.filter(
        (entry) => entry.aspect === space.aspect && entry.cardTier === tier,
      ).map((entry) => String(entry.cardId));
      expect(printed, `${tier} space`).toContain(String(space.cardId));
    }
  });
});

/** The pool a run starts with, for a test that drains part of it. */
const printedPoolOf = (run: EndeavorRun): AssetPool => run.shared.assetPool;
