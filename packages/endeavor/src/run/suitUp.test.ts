import { describe, expect, test } from "vitest";
import { PLAYABLE_CARDS, cardId, heroAspect, type DeckContents } from "@mc/content";
import { validateDeck } from "@mc/engine";
import { SHAWARMA_SUPPLY } from "../data/shawarma.js";
import { poolCopies } from "../rules/pool.js";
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

  test("pins the starting deck size settled by ticket 02: 40, or 41 for Valkyrie", () => {
    for (const [index, hero] of TIER_C.entries()) {
      const other = TIER_C[(index + 1) % TIER_C.length]!;
      const deck = deckOf(pair(hero, "aggression", other), 0);
      // Her identity set prints 16 cards, so her arithmetic is 16 + 25, not 15 + 25. Every other Tier-C hero is 40.
      expect(cardCount(deck), hero).toBe(hero === "25001a" ? 41 : 40);
    }
  });

  test("refuses to reach 40 by cutting an identity card, which is why Valkyrie starts at 41", () => {
    const deck = deckOf(pair("25001a", "aggression", "08001a"), 0);
    const tag = heroAspect(cardId("25001a"));
    const pool = new Map(PLAYABLE_CARDS.map((card) => [String(card.id), card]));
    const signature = deck.cards.find((entry) => {
      const card = pool.get(String(entry.cardId));
      return card !== undefined && "aspect" in card && card.aspect === tag;
    });
    expect(signature, "Valkyrie's deck holds her signature cards").toBeDefined();
    if (!signature) return;

    const trimmed: DeckContents = {
      ...deck,
      cards: deck.cards
        .map((entry) => (entry === signature ? { ...entry, quantity: entry.quantity - 1 } : entry))
        .filter((entry) => entry.quantity > 0),
    };
    expect(cardCount(trimmed)).toBe(40);
    // The identity set is mandatory at its printed quantities (RRG v1.8 p. 49), so 40 by this route is illegal.
    const verdict = validateDeck(trimmed, PLAYABLE_CARDS);
    expect(verdict.ok).toBe(false);
    if (verdict.ok) return;
    expect(verdict.problems.map((problem) => problem.code)).toContain("identity_set_mismatch");
  });

  test("seeds the shared state: the full pool, three empty shop spaces, the RNG at the seed and no rolls", () => {
    const result = pair("08001a", "aggression", "10001a");
    if (!result.ok) throw new Error("unreachable");
    const { shared } = result.run;
    expect(poolCopies(shared.assetPool)).toBe(640);
    expect(shared.shop.spaces.B).toEqual({ tier: "B", state: "unrestocked" });
    expect(shared.shop.spaces.A).toEqual({ tier: "A", state: "unrestocked" });
    expect(shared.shop.spaces.S).toEqual({ tier: "S", state: "unrestocked" });
    expect(shared.rng).toEqual({ value: 7, draws: 0 });
    expect(shared.rolls).toEqual([]);
    expect(shared.shawarma).toBe(SHAWARMA_SUPPLY);
    expect(result.run.schemaVersion).toBe(7);
    expect(result.run.modeVersion).toBe("3");
    expect(result.run.history).toEqual([]);
    expect(result.run.activeAttempt).toBeNull();
    expect(result.run.pendingSettlement).toBeNull();
    expect(result.run.debrief).toBeNull();
    expect(result.run.agents.map((agent) => [agent.shieldTech, agent.lossesInARow])).toEqual([
      [null, 0],
      [null, 0],
    ]);
    // Each starting hero is written into R-01/Tier C; every other cell waits for a win and a recruit (ticket 08).
    expect(result.run.agents.map((agent) => agent.heroDocument[1].C.recruit)).toEqual([
      cardId("08001a"),
      cardId("10001a"),
    ]);
    expect(result.run.agents[0].heroDocument[1].B.recruit).toBeNull();
    expect(result.run.agents[0].heroDocument[6].S.recruit).toBeNull();
    // The shared influence decks hold one hero per deck except the two chosen, in the table's order.
    expect(result.run.shared.influenceDeck.byTier.C).toHaveLength(12);
    expect(result.run.shared.influenceDeck.byTier.B).toHaveLength(25);
    expect(result.run.shared.influenceDeck.byTier.A).toHaveLength(17);
    expect(result.run.shared.influenceDeck.byTier.S).toHaveLength(15);
    expect(result.run.shared.influenceDeck.byTier.C).not.toContain(cardId("08001a"));
    expect(result.run.shared.candidates).toEqual([]);
  });

  test("names the run after its two heroes", () => {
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
    // The package is dealt as owned Assets, not taken from the pool: 25 one-copy cards, each with no bucket.
    expect(first.run.agents[0].deckAssets).toHaveLength(25);
    expect(first.run.agents[0].deckAssets.every((asset) => asset.source === "package")).toBe(true);
  });
});
