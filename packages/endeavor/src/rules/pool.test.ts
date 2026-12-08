import { describe, expect, test } from "vitest";
import {
  ALL_BUCKET_KEYS,
  ASSET_POOL_ENTRIES,
  PRINTED_BUCKET_KEYS,
  bucketKeyOf,
  bucketSupply,
  eligibleEntries,
  emptyAssetPool,
  entriesOfBucket,
  poolCopies,
  printedAssetPool,
  printedBucketKeyOf,
  returnToBucket,
  supplyOf,
  takeFromBucket,
  type PoolEntry,
} from "../index.js";

/**
 * The pool is the count over the catalogue, one bucket per card. These tests are about the edges: a take that must not
 * go below zero, a return that must not exceed what the page prints, and a card with no copies left that no draw may
 * offer even when the printed group around it still has some.
 */
describe("the shared Asset Pool", () => {
  test("starts with every printed copy: 640 across one bucket per card", () => {
    const pool = printedAssetPool();
    expect(poolCopies(pool)).toBe(640);
    expect(ALL_BUCKET_KEYS).toHaveLength(330);
    expect(PRINTED_BUCKET_KEYS).toHaveLength(16);
    // Eighteen cards are set aside at zero; every other bucket starts full.
    expect(ALL_BUCKET_KEYS.filter((key) => bucketSupply(pool, key) === 0)).toHaveLength(18);
  });

  test("an empty pool has every card bucket at zero", () => {
    const pool = emptyAssetPool();
    expect(poolCopies(pool)).toBe(0);
    expect(Object.keys(pool.supplies)).toHaveLength(330);
    for (const key of ALL_BUCKET_KEYS) expect(bucketSupply(pool, key)).toBe(0);
  });

  test("a bucket is one card, so two printings of a title are two supplies", () => {
    const entries = (name: string) =>
      ASSET_POOL_ENTRIES.filter((entry) => entry.printedName === name).map((entry) => bucketKeyOf(entry));
    const peter = entries("Spider-Man Peter P.");
    expect(peter).toHaveLength(2);
    expect(new Set(peter).size).toBe(2);
    // Each bucket keeps the printed group as a checksum key (the page's headers), but never as the supply.
    expect(new Set(ASSET_POOL_ENTRIES.map(printedBucketKeyOf)).size).toBe(16);
    expect(new Set(ALL_BUCKET_KEYS).size).toBe(330);
  });

  test("takes one copy at a time and never below zero", () => {
    const entry = entriesOfBucket("A", "basic").find((candidate) => candidate.printedName === "Side Holster");
    if (!entry) throw new Error("unreachable: Side Holster is printed in basic A with two copies");
    let pool = printedAssetPool();
    expect(supplyOf(pool, entry)).toBe(2);
    pool = takeFromBucket(pool, entry);
    expect(supplyOf(pool, entry)).toBe(1);
    pool = takeFromBucket(pool, entry);
    expect(supplyOf(pool, entry)).toBe(0);
    pool = takeFromBucket(pool, entry);
    expect(supplyOf(pool, entry)).toBe(0);
    // At zero the card is not eligible for a draw, even though the rest of Basic A still has copies.
    expect(eligibleEntries(pool, "A", "basic").map((candidate) => candidate.printedName)).not.toContain("Side Holster");
    expect(eligibleEntries(pool, "A", "basic").length).toBeGreaterThan(0);
  });

  test("returns exactly one copy and never beyond the printed quantity", () => {
    const entry = entriesOfBucket("A", "basic").find((candidate) => candidate.printedName === "Side Holster");
    if (!entry) throw new Error("unreachable: Side Holster is printed in basic A with two copies");
    let pool = takeFromBucket(takeFromBucket(printedAssetPool(), entry), entry);
    expect(supplyOf(pool, entry)).toBe(0);
    pool = returnToBucket(pool, entry);
    expect(supplyOf(pool, entry)).toBe(1);
    pool = returnToBucket(pool, entry);
    expect(supplyOf(pool, entry)).toBe(2);
    pool = returnToBucket(pool, entry);
    expect(supplyOf(pool, entry)).toBe(2);
  });

  test("keeps a zero-quantity entry at zero: returning to a set-aside card adds nothing", () => {
    const entry = entriesOfBucket("S", "basic").find((candidate) => candidate.printedName === "Helicarrier");
    if (!entry) throw new Error("unreachable: the Helicarrier is a set-aside basic S card");
    expect(entry.quantity).toBe(0);
    expect(supplyOf(returnToBucket(emptyAssetPool(), entry), entry)).toBe(0);
  });

  test("changes only the bucket it touches, and leaves the pool it was handed alone", () => {
    const entry = entriesOfBucket("A", "basic")[0] as PoolEntry;
    const before = printedAssetPool();
    const after = takeFromBucket(before, entry);
    for (const key of ALL_BUCKET_KEYS) {
      if (key === bucketKeyOf(entry)) continue;
      expect(bucketSupply(after, key), key).toBe(bucketSupply(before, key));
    }
    expect(supplyOf(before, entry)).toBe(entry.quantity);
  });

  test("offers only cards that still have a copy of their own", () => {
    const entries = eligibleEntries(printedAssetPool(), "S", "justice");
    expect(entries.every((entry) => entry.quantity > 0)).toBe(true);
    // The set-aside cards never surface, however many copies their printed group holds.
    expect(entries.map((entry) => entry.printedName)).not.toContain("Agent Coulson");
  });

  test("has no bucket the page does not print", () => {
    expect(entriesOfBucket("C", "protection")).toEqual([]);
    expect(eligibleEntries(printedAssetPool(), "C", "protection")).toEqual([]);
  });
});
