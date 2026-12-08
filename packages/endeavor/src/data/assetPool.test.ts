import { describe, expect, test } from "vitest";
import { PLAYABLE_CARDS, type AnyCard } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  POOL_ASPECTS,
  POOL_LISTED_COPIES,
  POOL_PRINTED_COPIES,
  POOL_PRINTED_TOTALS,
  type CardTier,
  type PrintedBucketKey,
} from "./assetPool.js";

/**
 * The catalogue is the mode's whole economy, so its tests are checksums against the printed page rather than
 * round-trips: a dropped line, a misread digit or a name that stops resolving must fail here, loudly, instead of
 * quietly shrinking the pool a campaign starts with.
 */
const byId = new Map(PLAYABLE_CARDS.map((card) => [String(card.id), card]));

const isPlayerCard = (card: AnyCard): boolean => "deckLimit" in card && "aspect" in card;

const aspectsOf = (card: AnyCard): string | undefined => ("aspect" in card ? card.aspect : undefined);

const bucketKey = (aspect: string, tier: CardTier): PrintedBucketKey => `${aspect}:${tier}` as PrintedBucketKey;

const entriesOf = (aspect: string, tier: CardTier) =>
  ASSET_POOL_ENTRIES.filter((entry) => entry.aspect === aspect && entry.cardTier === tier);

const sumOf = (entries: readonly { readonly quantity: number }[]): number =>
  entries.reduce((total, entry) => total + entry.quantity, 0);

/** The four buckets whose printed header does not add up to its own lines (see `assetPool.ts`'s header note). */
const HEADER_MISPRINTS: Readonly<Record<string, number>> = {
  "basic:A": 34,
  "basic:B": 42,
  "protection:S": 34,
  "protection:A": 41,
};

/** The page's sixteen buckets, as it prints them: basic has four tiers, every Aspect three. */
const PRINTED_BUCKETS = POOL_ASPECTS.flatMap((aspect) =>
  (aspect === "basic" ? (["S", "A", "B", "C"] as const) : (["S", "A", "B"] as const)).map((tier) =>
    bucketKey(aspect, tier),
  ),
);

describe("the printed Asset Pool catalogue", () => {
  test("is the 330 lines page 14 prints", () => {
    expect(ASSET_POOL_ENTRIES).toHaveLength(330);
    expect(PRINTED_BUCKETS).toHaveLength(16);
  });

  test("lists 640 copies: the page prints a 645 grand total, which its own lines do not reach", () => {
    expect(sumOf(ASSET_POOL_ENTRIES)).toBe(POOL_LISTED_COPIES);
    expect(POOL_LISTED_COPIES).toBe(640);
    expect(POOL_PRINTED_COPIES).toBe(645);
    // The page's grand total is its sixteen headers; the listed shortfall is exactly the four misprinted buckets.
    const headerSum = PRINTED_BUCKETS.reduce((total, key) => total + (POOL_PRINTED_TOTALS[key] ?? 0), 0);
    expect(headerSum).toBe(POOL_PRINTED_COPIES);
  });

  test("every bucket closes on its printed header, except the four the page itself gets wrong", () => {
    for (const key of PRINTED_BUCKETS) {
      const [aspect, tier] = key.split(":") as [string, CardTier];
      const entries = entriesOf(aspect, tier);
      const header = POOL_PRINTED_TOTALS[key];
      expect(header, `${key} has a printed header`).toBeDefined();
      expect(entries.length, `${key} has entries`).toBeGreaterThan(0);
      expect(sumOf(entries), `${key} listed copies`).toBe(HEADER_MISPRINTS[key] ?? header);
    }
  });

  test("counts exactly the buckets and entries the page prints, per bucket", () => {
    const counts: Readonly<Record<string, readonly [number, number]>> = {
      "basic:S": [24, 23],
      "basic:A": [21, 34],
      "basic:B": [16, 42],
      "basic:C": [23, 44],
      "protection:S": [22, 34],
      "protection:A": [22, 41],
      "protection:B": [18, 46],
      "leadership:S": [23, 38],
      "leadership:A": [28, 48],
      "leadership:B": [17, 50],
      "aggression:S": [22, 35],
      "aggression:A": [19, 38],
      "aggression:B": [19, 46],
      "justice:S": [21, 35],
      "justice:A": [19, 40],
      "justice:B": [16, 46],
    };
    for (const key of PRINTED_BUCKETS) {
      const [aspect, tier] = key.split(":") as [string, CardTier];
      const entries = entriesOf(aspect, tier);
      expect([entries.length, sumOf(entries)], key).toEqual(counts[key]);
    }
  });

  test("resolves every line to a playable player card at the Aspect the page prints it under", () => {
    for (const entry of ASSET_POOL_ENTRIES) {
      const card = byId.get(String(entry.cardId));
      expect(card, `${entry.printedName} (${String(entry.cardId)}) exists in content`).toBeDefined();
      if (!card) continue;
      expect(isPlayerCard(card), `${entry.printedName} is a player card`).toBe(true);
      expect(aspectsOf(card), `${entry.printedName} prints as ${entry.aspect}`).toBe(entry.aspect);
    }
  });

  test("gives each card one bucket, and the two titles the page prints twice two different cards", () => {
    const keys = new Set(
      ASSET_POOL_ENTRIES.map((entry) => `${entry.aspect}:${entry.cardTier}:${String(entry.cardId)}`),
    );
    expect(keys.size).toBe(ASSET_POOL_ENTRIES.length);
    const ids = new Set(ASSET_POOL_ENTRIES.map((entry) => String(entry.cardId)));
    expect(ids.size).toBe(ASSET_POOL_ENTRIES.length);
    // Exactly two titles print twice — each time in a different Aspect, as a different printing.
    const counts = new Map<string, number>();
    for (const entry of ASSET_POOL_ENTRIES) counts.set(entry.printedName, (counts.get(entry.printedName) ?? 0) + 1);
    expect(
      [...counts]
        .filter(([, count]) => count > 1)
        .map(([name]) => name)
        .sort(),
    ).toEqual(["Spider-Man Miles M.", "Spider-Man Peter P."]);
  });

  test("keeps every quantity inside the page's own no-more-than-three rule", () => {
    for (const entry of ASSET_POOL_ENTRIES) {
      expect(entry.quantity, `${entry.printedName}`).toBeGreaterThanOrEqual(0);
      expect(entry.quantity, `${entry.printedName}`).toBeLessThanOrEqual(3);
      expect(Number.isInteger(entry.quantity), `${entry.printedName}`).toBe(true);
    }
  });

  test("sets aside the Clearance Level deck's eighteen cards at zero", () => {
    const zeros = ASSET_POOL_ENTRIES.filter((entry) => entry.quantity === 0).map((entry) => entry.printedName);
    expect(zeros.sort()).toEqual(
      [
        "Agent 13",
        "Agent Coulson",
        "Black Widow",
        "Brawn",
        "Brother Voodoo",
        "Captain America",
        "Dum Dum Dugan",
        "Government Liason",
        "Helicarrier",
        "Maria Hill",
        "Mockingbird",
        "Monica Chang",
        "Nick Fury",
        "Quake",
        "Sky Destroyer",
        "Spider-Woman",
        "The Triskelion",
        "War Machine",
      ].sort(),
    );
  });

  test("buckets Spider-Man Peter P. twice as two different printings, which is why the key needs the Aspect", () => {
    const basic = entriesOf("basic", "A").find((entry) => entry.printedName === "Spider-Man Peter P.");
    const justice = entriesOf("justice", "A").find((entry) => entry.printedName === "Spider-Man Peter P.");
    expect(basic?.cardId).toBeDefined();
    expect(justice?.cardId).toBeDefined();
    expect(String(basic?.cardId)).not.toBe(String(justice?.cardId));
  });

  test("holds no identity-set card, so no pool bucket can collide with a hero's signature set", () => {
    // `rules/deck.ts` matches the identity set by card id and assumes the two sets are disjoint; this pins the assumption.
    for (const entry of ASSET_POOL_ENTRIES) {
      const aspect = aspectsOf(byId.get(String(entry.cardId))!);
      expect(aspect, `${entry.printedName} is not a hero-tagged card`).not.toMatch(/^hero:/);
    }
  });

  test("keeps the page's own spellings, so a resolution can be audited line by line", () => {
    const names = ASSET_POOL_ENTRIES.map((entry) => entry.printedName);
    // The page's typos are data: fixing them silently would hide the line they came from.
    expect(names).toContain("Government Liason");
    expect(names).toContain("Jacosta");
    expect(names).toContain('"Bring It!"');
  });

  test("every id is the card its line names, typos and abbreviated subtitles aside", () => {
    // Four names are printed differently from the card; the page is kept as it prints and the card is what it means.
    const pageSpellings: Readonly<Record<string, string>> = {
      "Government Liason": "Government Liaison",
      Jacosta: "Jocasta",
      "In-Betweeneer": "In-Betweener",
      "One Way Of Another": "One Way or Another",
    };
    const norm = (value: string): string =>
      value
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "");
    const mismatched: string[] = [];
    for (const entry of ASSET_POOL_ENTRIES) {
      const card = byId.get(String(entry.cardId));
      if (!card) continue;
      const printed = norm(pageSpellings[entry.printedName] ?? entry.printedName);
      // A printing whose subtitle the page abbreviates ("Peter P.", "Miles M.") still starts with the full title.
      const full = norm(card.name + (card.subtitle ?? ""));
      if (full !== printed && !full.startsWith(printed)) mismatched.push(`${entry.printedName} -> ${card.name}`);
    }
    expect(mismatched).toEqual([]);
  });
});
