import { describe, expect, it } from "vitest";
import { PLAYABLE_CARDS, type AnyCard } from "@mc/content";
import { TECH_DISPLAY, isTechCard } from "./tech.js";

const cards: readonly AnyCard[] = Array.isArray(PLAYABLE_CARDS) ? PLAYABLE_CARDS : Object.values(PLAYABLE_CARDS);
const byId = new Map(cards.map((card) => [String(card.id), card]));

describe("the SHIELD Tech display", () => {
  it("holds the eight Sinister Motives upgrades", () => {
    expect(TECH_DISPLAY.map(String)).toEqual([
      "27182a",
      "27183a",
      "27184a",
      "27185a",
      "27186a",
      "27187a",
      "27188a",
      "27189a",
    ]);
    expect(TECH_DISPLAY.filter((cardId) => isTechCard(cardId))).toHaveLength(8);
  });

  it("is eight Basic, permanent, single-copy upgrades whose other face is the Enhanced one", () => {
    for (const cardId of TECH_DISPLAY) {
      const card = byId.get(String(cardId));
      expect(card, String(cardId)).toBeDefined();
      if (!card || card.type !== "upgrade") throw new Error(`${String(cardId)} is not an upgrade`);
      expect(card.aspect).toBe("basic");
      expect(card.deckLimit).toBe(1);
      expect(card.keywords?.some((keyword) => keyword.name === "permanent")).toBe(true);
      expect(card.flipSide, `${card.name} prints no Enhanced face`).toBeDefined();
      expect(card.flipSide?.traits).toContain("ENHANCED");
    }
  });

  it("answers false for a card outside the display", () => {
    expect(isTechCard(cards[0]!.id)).toBe(false);
  });
});
