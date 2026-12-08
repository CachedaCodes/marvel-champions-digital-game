import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import { HERO_TIERS, heroTierOf, tierCHeroesOf } from "./heroTiers.js";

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
    expect(HERO_TIERS).toHaveLength(31);
  });

  test("offers Suit-Up the rulebook's eight Tier-C heroes", () => {
    expect(tierCHeroesOf().map((hero) => hero.id)).toEqual(
      RULEBOOK.filter(([, , tier]) => tier === "C").map(([, id]) => cardId(id)),
    );
  });

  test("leaves a hero outside the table untiered", () => {
    expect(heroTierOf(cardId("27010a"))).toBeUndefined();
  });
});
