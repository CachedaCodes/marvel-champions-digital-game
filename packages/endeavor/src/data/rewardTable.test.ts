import { describe, expect, it } from "vitest";
import { PLAYABLE_CARDS } from "@mc/content";
import {
  LOOT_TIERS,
  REWARD_CARD_TIER,
  REWARD_TABLE,
  isCardReward,
  needsAspectRoll,
  rewardTypeOf,
} from "./rewardTable.js";
import { SHAWARMA_CARD_ID, SHAWARMA_SUPPLY } from "./shawarma.js";
import { DROP_ZONES } from "./realities.js";
import type { RewardType } from "../run/types.js";

/**
 * The chart as printed on p. 5, transcribed again here on purpose: this is the pin. It is written from the page, not
 * imported from `rewardTable.ts`, so an edit to the table has to justify itself against the page.
 */
const PRINTED: readonly (readonly RewardType[])[] = [
  [
    "nothing",
    "tier-c-basic",
    "tier-c-basic",
    "tier-b-roll",
    "tier-b-roll",
    "tier-a-roll",
    "tier-a-roll",
    "tier-s-roll",
  ],
  [
    "nothing",
    "tier-c-basic",
    "tier-c-basic",
    "tier-b-roll",
    "tier-b-roll",
    "tier-a-roll",
    "tier-a-roll",
    "tier-s-roll",
  ],
  [
    "tier-c-basic",
    "tier-c-basic",
    "tier-b-roll",
    "tier-b-roll",
    "tier-a-roll",
    "tier-a-roll",
    "tier-s-roll",
    "tier-s-roll",
  ],
  [
    "tier-c-basic",
    "tier-c-basic",
    "tier-b-roll",
    "tier-b-roll",
    "tier-a-roll",
    "tier-a-roll",
    "tier-s-roll",
    "tier-s-roll",
  ],
  [
    "tier-c-basic",
    "tier-b-roll",
    "tier-b-roll",
    "tier-a-roll",
    "tier-a-roll",
    "tier-s-roll",
    "tier-s-roll",
    "shawarma",
  ],
  ["tier-b-roll", "tier-b-roll", "tier-a-roll", "tier-a-roll", "tier-s-roll", "tier-s-roll", "shawarma", "shawarma"],
];

const REWARDS: readonly RewardType[] = [
  "nothing",
  "tier-c-basic",
  "tier-b-roll",
  "tier-a-roll",
  "tier-s-roll",
  "shawarma",
];

describe("the D6 Analog Chart", () => {
  it("is 6 rows of 8 cells, one row per die face and one column per Loot Tier", () => {
    expect(REWARD_TABLE).toHaveLength(6);
    for (const row of REWARD_TABLE) expect(row).toHaveLength(8);
    expect(LOOT_TIERS).toEqual(["L-1", "L-2", "L-3", "L-4", "L-5", "L-6", "L-7", "L-8"]);
  });

  it("matches the printed page cell by cell", () => {
    expect(REWARD_TABLE).toEqual(PRINTED);
  });

  it("keeps the page's Tier C Basic at a D6 of 2 on L-3, where the companion has a Tier B Roll", () => {
    // The one cell the companion's transcribed table disagrees with printed p. 5 on (ticket 06, 2026-12-09). The page
    // wins; if a later re-read overturns this, both this expectation and the ticket's note move together.
    expect(rewardTypeOf("L-3", 2)).toBe("tier-c-basic");
  });

  it("only ever names a known Reward Type", () => {
    const cells = REWARD_TABLE.flat();
    for (const cell of cells) expect(REWARDS).toContain(cell);
    // Every type is reachable, so no branch of the settler is dead.
    for (const reward of REWARDS) expect(cells).toContain(reward);
  });

  it("names Shawarma only in the L-7 and L-8 columns", () => {
    for (const [die, row] of REWARD_TABLE.entries()) {
      for (const [column, cell] of row.entries()) {
        if (cell !== "shawarma") continue;
        expect(LOOT_TIERS[column], `die ${die + 1}`).toMatch(/^L-[78]$/);
      }
    }
  });

  it("reads the reverse direction too: a D6 out of range is a data bug, not a silent 'nothing'", () => {
    expect(rewardTypeOf("L-1", 1)).toBe("nothing");
    expect(rewardTypeOf("L-8", 6)).toBe("shawarma");
    expect(() => rewardTypeOf("L-1", 0)).toThrow(RangeError);
    expect(() => rewardTypeOf("L-1", 7)).toThrow(RangeError);
  });

  it("knows which rewards need a second roll and which draw a card", () => {
    expect(REWARDS.filter(needsAspectRoll)).toEqual(["tier-b-roll", "tier-a-roll", "tier-s-roll"]);
    expect(REWARDS.filter(isCardReward)).toEqual(["tier-c-basic", "tier-b-roll", "tier-a-roll", "tier-s-roll"]);
    expect(REWARD_CARD_TIER).toEqual({
      nothing: null,
      "tier-c-basic": "C",
      "tier-b-roll": "B",
      "tier-a-roll": "A",
      "tier-s-roll": "S",
      shawarma: null,
    });
  });
});

describe("Shawarma", () => {
  it("resolves to the printed campaign card: Basic, Max 1 per deck, in the playable pool", () => {
    const card = PLAYABLE_CARDS.find((candidate) => String(candidate.id) === String(SHAWARMA_CARD_ID));
    expect(card?.name).toBe("Shawarma");
    expect(card?.type).toBe("resource");
    expect("aspect" in card! ? card.aspect : null).toBe("basic");
    expect("deckLimit" in card! ? card.deckLimit : null).toBe(1);
  });

  it("has a positive finite supply for the run", () => {
    expect(SHAWARMA_SUPPLY).toBeGreaterThan(0);
    expect(Number.isInteger(SHAWARMA_SUPPLY)).toBe(true);
  });
});

describe("the printed Loot Tiers", () => {
  it("gives every one of the 60 rows three tiers out of L-1..L-8", () => {
    expect(DROP_ZONES).toHaveLength(60);
    for (const row of DROP_ZONES) {
      expect(row.loot, `Reality ${row.reality} DZ-${row.dz}`).toHaveLength(3);
      for (const tier of row.loot) expect(LOOT_TIERS, `Reality ${row.reality} DZ-${row.dz}`).toContain(tier);
    }
  });
});
