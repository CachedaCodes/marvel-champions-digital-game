import { describe, expect, test } from "vitest";
import { PLAYABLE_CARDS, cardId } from "@mc/content";
import { HERO_TIERS, heroDecksByTier, heroTierOf, tierCHeroesOf } from "./heroTiers.js";

/**
 * The Endeavor rulebook's four Hero Tiers, written out with the identity each name means. The names are the
 * rulebook's (app_rough_reqs.md, "Hero Tiers"); the ids are the game's own identity cards, which is what the run
 * stores. Two names the rulebook distinguishes share a printed name in the game and are named here by printing:
 * "Spider-Man (Peter)" is the Core Set identity, "Spider-Man (Miles)" the Sinister Motives one.
 */
const RULEBOOK: readonly [string, string, string][] = [
  // Tier C
  ["Black Widow", "08001a", "C"],
  ["Groot", "16001a", "C"],
  ["Hawkeye", "04001a", "C"],
  ["Hulk", "10001a", "C"],
  ["Rocket Raccoon", "16029a", "C"],
  ["She-Hulk", "01019a", "C"],
  ["Thor", "06001a", "C"],
  ["Valkyrie", "25001a", "C"],
  // Tier B
  ["Adam Warlock", "21031a", "B"],
  ["Black Panther", "01040a", "B"],
  ["Drax", "19001a", "B"],
  ["Ms. Marvel", "05001a", "B"],
  ["Nebula", "22001a", "B"],
  ["Spider-Man (Peter)", "01001a", "B"],
  ["War Machine", "23001a", "B"],
  ["Wasp", "13001a", "B"],
  // Tier A
  ["Gamora", "18001a", "A"],
  ["Iron Man", "01029a", "A"],
  ["Quicksilver", "14001a", "A"],
  ["Spectrum", "21001a", "A"],
  ["Spider-Man (Miles)", "27030a", "A"],
  ["Spider-Woman", "04031a", "A"],
  ["Star-Lord", "17001a", "A"],
  ["Vision", "26001a", "A"],
  // Tier S
  ["Ant-Man", "12001a", "S"],
  ["Captain America", "03001a", "S"],
  ["Captain Marvel", "01010a", "S"],
  ["Doctor Strange", "09001a", "S"],
  ["Ghost-Spider", "27001a", "S"],
  ["Scarlet Witch", "15001a", "S"],
  ["Venom", "20001a", "S"],
];

describe("hero tiers", () => {
  test("gives every one of the rulebook's 31 heroes the tier it prints", () => {
    for (const [name, id, tier] of RULEBOOK) {
      expect(heroTierOf(cardId(id)), name).toBe(tier);
    }
    // The 31 are the `source: "rulebook"` rows, unchanged by ticket 08's extensions even where the owner's list grades
    // one differently.
    const rulebook = HERO_TIERS.filter((entry) => entry.source === "rulebook");
    expect(rulebook).toHaveLength(31);
    for (const [name, id, tier] of RULEBOOK) {
      const entry = rulebook.find((candidate) => String(candidate.identityCardId) === id);
      expect(entry?.tier, name).toBe(tier);
    }
  });

  test("tiers every hero deck exactly once, extensions included", () => {
    const decks = new Map<string, string>();
    for (const card of PLAYABLE_CARDS) {
      if (card.type !== "hero_identity") continue;
      // A progressing identity is one deck: tier it by its first version, as the table does.
      const identity = String(card.progressingIdentity?.versions[0] ?? card.id);
      decks.set(identity, card.name);
    }
    expect(HERO_TIERS).toHaveLength(decks.size);
    expect(new Set(HERO_TIERS.map((entry) => String(entry.identityCardId))).size).toBe(HERO_TIERS.length);
    for (const [identity, name] of decks) {
      expect(heroTierOf(cardId(identity)), name).toBeDefined();
    }
    // The other versions of a progressing deck resolve to the same tier.
    expect(heroTierOf(cardId("29002a"))).toBe(heroTierOf(cardId("29001a")));
  });

  test("records the owner's list grade on every extension", () => {
    const extensions = HERO_TIERS.filter((entry) => entry.source === "extension");
    expect(extensions).toHaveLength(40);
    for (const entry of extensions) expect(entry.note, String(entry.identityCardId)).toBeTruthy();
    expect(extensions.filter((entry) => entry.note === "unranked default")).toHaveLength(6);
  });

  test("offers Suit-Up the rulebook's eight Tier-C heroes first, then the six extensions", () => {
    const roster = tierCHeroesOf().map((hero) => String(hero.id));
    expect(roster).toHaveLength(14);
    expect(roster.slice(0, 8)).toEqual(RULEBOOK.filter(([, , tier]) => tier === "C").map(([, id]) => id));
    expect(roster.slice(8)).toEqual(["37001a", "48001a", "46001a", "38001a", "47001a", "53001a"]);
  });

  test("groups the influence decks one hero deck per tier, in table order", () => {
    const decks = heroDecksByTier();
    expect(decks.C).toHaveLength(14);
    expect(decks.B).toHaveLength(25);
    expect(decks.A).toHaveLength(17);
    expect(decks.S).toHaveLength(15);
    expect(decks.C.map(String).slice(0, 8)).toEqual(RULEBOOK.filter(([, , tier]) => tier === "C").map(([, id]) => id));
  });

  test("leaves a hero outside the table untiered", () => {
    expect(heroTierOf(cardId("27010a"))).toBeUndefined();
  });
});
