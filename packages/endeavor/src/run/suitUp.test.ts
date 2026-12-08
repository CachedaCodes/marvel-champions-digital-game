import { describe, expect, test } from "vitest";
import { PLAYABLE_CARDS, cardId, type DeckContents } from "@mc/content";
import { validateDeck } from "@mc/engine";
import { suitUp, type StartingAspect, type SuitUpResult } from "./suitUp.js";

/** The rulebook's Tier-C heroes, in the table's order. */
const TIER_C = [
  "08001a", // Black Widow
  "16001a", // Groot
  "04001a", // Hawkeye
  "10001a", // Hulk
  "16029a", // Rocket Raccoon
  "01019a", // She-Hulk
  "06001a", // Thor
  "25001a", // Valkyrie
] as const;

const NOW = "2026-12-08T10:00:00.000Z";

const deckOf = (result: SuitUpResult, seat: 0 | 1): DeckContents => {
  if (!result.ok) throw new Error(`Suit-Up failed: ${result.problems.join("; ")}`);
  return result.run.agents[seat].deck;
};

const cardCount = (deck: DeckContents): number => deck.cards.reduce((total, entry) => total + entry.quantity, 0);

const pair = (hero: string, aspect: StartingAspect, otherHero: string) =>
  suitUp({
    agents: [
      { hero: cardId(hero), aspect },
      { hero: cardId(otherHero), aspect: aspect === "aggression" ? "protection" : "aggression" },
    ],
    seed: 7,
    now: NOW,
    id: "run-1",
    writeId: "write-1",
  });

describe("Suit-Up", () => {
  test("builds two distinct, legal decks of signature cards plus the package, for every Tier-C pairing", () => {
    for (const [index, hero] of TIER_C.entries()) {
      const other = TIER_C[(index + 1) % TIER_C.length]!;
      for (const aspect of ["aggression", "protection"] as const) {
        const result = pair(hero, aspect, other);
        expect(result.ok, `${hero} / ${aspect}`).toBe(true);
        for (const seat of [0, 1] as const) {
          const deck = deckOf(result, seat);
          const label = `${hero} ${aspect} seat ${seat}`;
          // Endeavor deals a hero's signature cards (15, or 16 for Valkyrie's kit) plus the package's 25.
          expect(cardCount(deck), label).toBeGreaterThanOrEqual(40);
          expect(cardCount(deck), label).toBeLessThanOrEqual(50);
          expect(validateDeck(deck, PLAYABLE_CARDS), label).toEqual({ ok: true });
        }
      }
    }
  });

  test("gives each Agent its hero's signature cards and its starting Aspect", () => {
    const result = pair("08001a", "aggression", "10001a");
    const widow = deckOf(result, 0);
    expect(widow.identityCardId).toBe(cardId("08001a"));
    expect(widow.aspects).toEqual(["aggression"]);
    // Black Widow's signature cards are the fifteen her own hero tag names, and the rest is the package.
    const signatureCount = widow.cards
      .filter((entry) =>
        ["08002", "08003", "08004", "08005", "08006", "08007", "08008", "08009", "08010"].includes(
          String(entry.cardId),
        ),
      )
      .reduce((total, entry) => total + entry.quantity, 0);
    expect(signatureCount).toBe(15);
    expect(cardCount(widow) - signatureCount).toBe(25);
  });

  test("names the run after its two heroes", () => {
    if (!pair("08001a", "aggression", "10001a").ok) throw new Error("unreachable");
    const result = pair("08001a", "aggression", "10001a");
    if (!result.ok) throw new Error("unreachable");
    expect(result.run.name).toBe("Black Widow & Hulk · 2026-12-08");
  });

  test("is a pure function of the choices: the same Suit-Up produces the same run", () => {
    const first = pair("08001a", "aggression", "10001a");
    const other = suitUp({
      agents: [
        { hero: cardId("10001a"), aspect: "protection" },
        { hero: cardId("08001a"), aspect: "aggression" },
      ],
      seed: 7,
      now: NOW,
      id: "run-1",
      writeId: "write-1",
    });
    if (!first.ok || !other.ok) throw new Error("unreachable");
    // The seats keep their own order and their own ids; every other part of the record is a function of the choices.
    expect(other.run.agents[0]?.identityCardId).toBe(first.run.agents[1]?.identityCardId);
    expect(other.run.agents[0]?.deck).toEqual(first.run.agents[1]?.deck);
    expect(other.run.agents[1]?.deck).toEqual(first.run.agents[0]?.deck);
    expect(other.run.seed).toBe(first.run.seed);
    expect(other.run.name).toBe("Hulk & Black Widow · 2026-12-08");
    expect(first.run.agents[0].xp).toBe(0);
    expect(first.run.agents[0].unlockedAspects).toEqual(["basic", "aggression"]);
    expect(first.run.agents[0].generalAssets).toEqual([]);
  });
});
