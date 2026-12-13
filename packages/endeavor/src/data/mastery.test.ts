import { describe, expect, it } from "vitest";
import { PLAYABLE_CARDS, cardId } from "@mc/content";
import { marketCardsOf, masteryCardOf, masteryDeckOf, milanoSpecificCardsOf } from "./mastery.js";

/**
 * The Mastery deck identified from the content data (ticket 23, seam 2): Galaxy's Most Wanted's Market cards are the
 * campaign-specific player cards of `the_market` that print a Unit Cost (28 cards, 16150–16177); the Milano-specific
 * ones among them — the eight carrying the MILANO MOD trait, whose text keys off controlling the Milano — are excluded,
 * leaving the twenty cards of the Mastery deck. Unit costs are read off the cards themselves, never restated here.
 */
describe("the GMW Market set", () => {
  it("is every the_market campaign card with a printed Unit Cost, once each", () => {
    const market = PLAYABLE_CARDS.filter(
      (card) =>
        "specificTo" in card &&
        card.specificTo?.kind === "campaign" &&
        String(card.specificTo.encounterSetId) === "the_market" &&
        "unitCost" in card &&
        typeof card.unitCost === "number",
    );
    expect(market).toHaveLength(28);
    expect(marketCardsOf().map((entry) => String(entry.cardId))).toEqual(market.map((card) => String(card.id)).sort());
    expect(new Set(marketCardsOf().map((entry) => String(entry.cardId)))).toHaveProperty("size", 28);
    expect(String(marketCardsOf()[0]!.cardId)).toBe("16150");
    expect(String(marketCardsOf().at(-1)!.cardId)).toBe("16177");
  });

  it("reads each Unit Cost off the card itself", () => {
    for (const entry of marketCardsOf()) {
      const card = PLAYABLE_CARDS.find((candidate) => String(candidate.id) === String(entry.cardId))!;
      expect("unitCost" in card && card.unitCost).toBe(entry.unitCost);
      expect(entry.name).toBe(card.name);
    }
    expect(masteryCardOf(cardId("16150"))?.unitCost).toBe(1); // Brainstorm
    expect(masteryCardOf(cardId("16158"))?.unitCost).toBe(3); // Close Call
    expect(masteryCardOf(cardId("16174"))?.unitCost).toBe(7); // Grand Strategy
  });
});

describe("the Milano-specific exclusion", () => {
  it("is the eight Market cards carrying the MILANO MOD trait", () => {
    const milano = PLAYABLE_CARDS.filter(
      (card) =>
        "traits" in card &&
        card.traits.some((trait) => String(trait) === "MILANO MOD") &&
        "specificTo" in card &&
        String(card.specificTo?.encounterSetId) === "the_market",
    );
    expect(milano.map((card) => String(card.id)).sort()).toEqual([
      "16162", // Armor Plating
      "16163", // Heavy Cannon
      "16164", // Hyper Thrusters
      "16165", // Reactor Core
      "16170", // Cargo Hold
      "16171", // Mounted Laser
      "16172", // Navigation Column
      "16173", // Targeting Screen
    ]);
    expect(milanoSpecificCardsOf().map((entry) => String(entry.cardId))).toEqual(
      milano.map((card) => String(card.id)).sort(),
    );
  });

  it("leaves a twenty-card Mastery deck: the Market minus the Milano mods, each card once", () => {
    const deck = masteryDeckOf();
    expect(deck).toHaveLength(20);
    expect(new Set(deck.map((entry) => String(entry.cardId)))).toHaveProperty("size", 20);
    const market = new Set(marketCardsOf().map((entry) => String(entry.cardId)));
    const milano = new Set(milanoSpecificCardsOf().map((entry) => String(entry.cardId)));
    for (const entry of deck) {
      expect(market.has(String(entry.cardId))).toBe(true);
      expect(milano.has(String(entry.cardId))).toBe(false);
    }
    expect(market.size).toBe(deck.length + milano.size);
    // The printed Unit Costs of the twenty: four each at 1, 2, 3, 5 and 7 (the 4s and 6s are all Milano mods).
    const byCost = new Map<number, number>();
    for (const entry of deck) byCost.set(entry.unitCost, (byCost.get(entry.unitCost) ?? 0) + 1);
    expect([...byCost.entries()].sort()).toEqual([
      [1, 4],
      [2, 4],
      [3, 4],
      [5, 4],
      [7, 4],
    ]);
  });

  it("names no other card a Mastery Card", () => {
    expect(masteryCardOf(cardId("16162"))).toBeUndefined(); // Armor Plating: a Milano mod
    expect(masteryCardOf(cardId("16171"))).toBeUndefined(); // Mounted Laser: a Milano mod
    expect(masteryCardOf(cardId("01087"))).toBeUndefined(); // Haymaker: an ordinary Basic card
    expect(masteryCardOf(cardId("16150"))?.name).toBe("Brainstorm");
  });
});
