import { describe, expect, test } from "vitest";
import { PLAYABLE_CARDS, type AnyCard } from "@mc/content";
import { ASSET_POOL_ENTRIES, type PoolEntry } from "./assetPool.js";
import {
  CLEARANCE_RANK_COSTS,
  CLEARANCE_RANKS,
  CLEARANCE_SET_ASIDE_CARDS,
  SPECIALIZATIONS,
  clearanceCostOf,
  clearanceRewardOf,
  specializationAspectOf,
  type ClearanceRank,
  type Specialization,
} from "./clearance.js";

/**
 * The Clearance transcription (ticket 20), checksummed against the printed pages the way `assetPool.test.ts`
 * checksums page 14: the 24-card set-aside deck of printed p. 11, the fixed card each column of printed p. 12
 * grants per rank, and the rank costs. Every card id must resolve to exactly one Asset Pool entry, because the
 * claimed copy's Card Tier is that entry's tier and its printed name is that entry's name.
 */
const byId = new Map(PLAYABLE_CARDS.map((card) => [String(card.id), card]));
const entryById = new Map<string, PoolEntry>(ASSET_POOL_ENTRIES.map((entry) => [String(entry.cardId), entry]));

const isPlayerCard = (card: AnyCard): boolean => "deckLimit" in card && "aspect" in card;

/** The four columns of printed p. 12, left to right, and the Aspect each is named by. */
const EXPECTED_COLUMNS: readonly { readonly specialization: Specialization; readonly aspect: string }[] = [
  { specialization: "commander", aspect: "leadership" },
  { specialization: "cavalry", aspect: "protection" },
  { specialization: "infiltrator", aspect: "justice" },
  { specialization: "tactician", aspect: "aggression" },
];

/** The card each rank grants, by column, in rank order (02, 03, 04, 06, 07, 08): printed p. 12. */
const EXPECTED_COLUMN_CARDS: Readonly<Record<Specialization, readonly string[]>> = {
  commander: ["01069", "23016", "01073", "21011", "01067", "01084"],
  cavalry: ["01081", "01080", "27055", "01075", "04020", "01083"],
  infiltrator: ["01064", "27042", "27043", "27041", "27040", "08012"],
  tactician: ["01056", "27044", "27054", "27047", "27046", "08011"],
};
const CARD_RANKS: readonly ClearanceRank[] = [2, 3, 4, 6, 7, 8];

/** The set-aside deck (printed p. 11), grouped by Aspect, in the order the page lists each group. */
const EXPECTED_SET_ASIDE: Readonly<Record<string, readonly string[]>> = {
  basic: ["27046", "27047", "27054", "01083", "01084", "27055", "04020"],
  leadership: ["21011", "23016", "01069", "01067", "01073"],
  justice: ["08011", "27044", "27043", "27042", "27040", "27041", "01064", "08012"],
  protection: ["01081", "01080", "01075"],
  aggression: ["01056"],
};

describe("the Clearance document (printed pp. 11–12)", () => {
  test("has the four printed specializations, in column order, each named by its Aspect", () => {
    expect(SPECIALIZATIONS).toEqual(EXPECTED_COLUMNS.map((column) => column.specialization));
    for (const { specialization, aspect } of EXPECTED_COLUMNS) {
      expect(specializationAspectOf(specialization), specialization).toBe(aspect);
    }
  });

  test("prices the ten ranks as printed: 01 START, then 250, 500, 750, four thousands and two ten-thousands", () => {
    expect(CLEARANCE_RANKS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(CARD_RANKS.map((rank) => clearanceCostOf(rank))).toEqual([250, 500, 750, 1000, 1000, 1000]);
    expect(CLEARANCE_RANK_COSTS).toEqual({
      1: 0,
      2: 250,
      3: 500,
      4: 750,
      5: 1000,
      6: 1000,
      7: 1000,
      8: 1000,
      9: 10000,
      10: 10000,
    });
  });

  test("grants each column its fixed printed card at ranks 02–04 and 06–08, the LMD at 05 and Mastery Units at 09–10", () => {
    for (const specialization of SPECIALIZATIONS) {
      expect(clearanceRewardOf(specialization, 1), `${specialization} 01`).toEqual({ kind: "start" });
      CARD_RANKS.forEach((rank, index) => {
        expect(clearanceRewardOf(specialization, rank), `${specialization} ${rank}`).toEqual({
          kind: "card",
          cardId: EXPECTED_COLUMN_CARDS[specialization][index],
        });
      });
      expect(clearanceRewardOf(specialization, 5), `${specialization} 05`).toEqual({ kind: "lmd" });
      expect(clearanceRewardOf(specialization, 9), `${specialization} 09`).toEqual({ kind: "mastery-unit" });
      expect(clearanceRewardOf(specialization, 10), `${specialization} 10`).toEqual({ kind: "mastery-unit" });
    }
  });

  test("sets aside exactly the 24 printed cards, one copy each, grouped Basics 7, Leadership 5, Justice 8, Protection 3, Aggression 1", () => {
    expect(CLEARANCE_SET_ASIDE_CARDS).toHaveLength(24);
    for (const [aspect, cardIds] of Object.entries(EXPECTED_SET_ASIDE)) {
      const listed = CLEARANCE_SET_ASIDE_CARDS.filter((card) => card.aspect === aspect).map((card) =>
        String(card.cardId),
      );
      expect(listed, aspect).toEqual([...cardIds]);
    }
    const ids = CLEARANCE_SET_ASIDE_CARDS.map((card) => String(card.cardId));
    expect(new Set(ids).size).toBe(24);
  });

  test("the set-aside deck is exactly the cards the four columns grant — no ninth card hides in either list", () => {
    const granted = SPECIALIZATIONS.flatMap((specialization) =>
      CARD_RANKS.map((rank) => clearanceRewardOf(specialization, rank)),
    )
      .filter((reward) => reward.kind === "card")
      .map((reward) => String(reward.cardId))
      .sort();
    const setAside = CLEARANCE_SET_ASIDE_CARDS.map((card) => String(card.cardId)).sort();
    expect(granted).toEqual(setAside);
    expect(granted).toHaveLength(24);
  });

  test("resolves every transcribed card to a playable card and to exactly one Asset Pool entry at its own Aspect", () => {
    for (const { cardId, aspect } of CLEARANCE_SET_ASIDE_CARDS) {
      const card = byId.get(String(cardId));
      expect(card, `${String(cardId)} exists in content`).toBeDefined();
      if (!card) continue;
      expect(isPlayerCard(card), `${card.name} is a player card`).toBe(true);
      const entry = entryById.get(String(cardId));
      expect(entry, `${card.name} has a pool entry`).toBeDefined();
      expect(entry?.aspect).toBe(aspect);
    }
  });

  test("leaves the Supply as printed p. 14 already set it aside: fifteen sole copies at zero, nine cards keeping pool copies", () => {
    // The settled reading (ticket 20): p. 14's quantities are post-set-aside (printed p. 2), so claiming a
    // Clearance card never decrements a bucket — the set-aside copy is its own copy.
    const withCopies = CLEARANCE_SET_ASIDE_CARDS.filter(
      (card) => (entryById.get(String(card.cardId))?.quantity ?? 0) > 0,
    )
      .map((card) => entryById.get(String(card.cardId))!.printedName)
      .sort();
    expect(withCopies).toEqual(
      [
        "Armored Vest",
        "Command Team",
        "Field Agent",
        "Get Ready",
        "Global Logistics",
        "Homeland Intervention",
        "Med Team",
        "Surveillance Team",
        "Tac Team",
      ].sort(),
    );
    const atZero = CLEARANCE_SET_ASIDE_CARDS.filter((card) => entryById.get(String(card.cardId))?.quantity === 0);
    expect(atZero).toHaveLength(15);
  });
});
