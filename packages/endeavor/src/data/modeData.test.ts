import { describe, expect, test } from "vitest";
import { PLAYABLE_CARDS } from "@mc/content";
import { HERO_TIERS, tierCHeroesOf } from "./heroTiers.js";
import { STARTER_DECKS, starterDeckFor } from "./starterDecks.js";
import { STARTING_ASPECTS, starterPackageOf } from "./starterPackages.js";

const pool = new Map(PLAYABLE_CARDS.map((card) => [String(card.id), card]));

describe("mode data", () => {
  test("resolves every tiered hero to an identity in the pool", () => {
    for (const entry of HERO_TIERS) {
      const card = pool.get(String(entry.identityCardId));
      expect(card?.type, String(entry.identityCardId)).toBe("hero_identity");
    }
    expect(tierCHeroesOf()).toHaveLength(14);
  });

  test("gives every tiered hero a precon to read signature cards from", () => {
    for (const entry of HERO_TIERS) {
      expect(starterDeckFor(entry.identityCardId), String(entry.identityCardId)).toBeDefined();
    }
    // A hero may ship several precons (one per aspect); the lookup answers one of them, by identity, never by name.
    expect(STARTER_DECKS.length).toBeGreaterThanOrEqual(HERO_TIERS.length);
  });

  test("resolves both starter packages to twenty-five cards of their own Aspect or Basic", () => {
    for (const aspect of STARTING_ASPECTS) {
      const codes = starterPackageOf(aspect);
      expect(codes, aspect).toHaveLength(25);
      expect(new Set(codes.map(String)).size, aspect).toBe(25);
      for (const code of codes) {
        const card = pool.get(String(code));
        expect(card?.type, `${aspect} ${String(code)}`).not.toBe("hero_identity");
        const printed = card !== undefined && "aspect" in card ? card.aspect : undefined;
        expect([aspect, "basic"], `${aspect} ${String(code)}`).toContain(printed);
      }
    }
  });

  test("keeps the two packages distinct where the mode printed them distinct", () => {
    const aggression = new Set(starterPackageOf("aggression").map(String));
    const protection = starterPackageOf("protection").map(String);
    // Nine Basic cards are shared (First Aid and Haymaker are not): every other card is the package's own.
    expect(protection.filter((code) => aggression.has(code))).toHaveLength(9);
  });
});
