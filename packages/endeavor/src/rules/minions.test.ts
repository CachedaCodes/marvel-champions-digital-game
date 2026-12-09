import { describe, expect, it } from "vitest";
import { PLAYABLE_CARDS, type AnyCard } from "@mc/content";
import { lootTierOfMinionHealth, minionHealthOf, SIDE_SCHEME_XP } from "./minions.js";

const cards: readonly AnyCard[] = Array.isArray(PLAYABLE_CARDS) ? PLAYABLE_CARDS : Object.values(PLAYABLE_CARDS);
const minions = cards.filter((card) => card.type === "minion");

describe("a minion's Loot band", () => {
  it("pays L-1 for 2–4 health, L-2 for 5–7 and L-3 for 8 or more", () => {
    expect([1, 2, 4].map(lootTierOfMinionHealth)).toEqual([null, "L-1", "L-1"]);
    expect([5, 7].map(lootTierOfMinionHealth)).toEqual(["L-2", "L-2"]);
    expect([8, 12].map(lootTierOfMinionHealth)).toEqual(["L-3", "L-3"]);
    expect(lootTierOfMinionHealth(0)).toBeNull();
    expect(lootTierOfMinionHealth(-3)).toBeNull();
  });

  it("resolves every printed minion to a health and a band, or to the documented 1-health gap", () => {
    expect(minions.length).toBeGreaterThan(0);
    for (const minion of minions) {
      const health = minionHealthOf(minion.id, PLAYABLE_CARDS);
      expect(health, String(minion.id)).not.toBeNull();
      const band = lootTierOfMinionHealth(health!);
      if (band === null) expect(health, `${minion.name} is unbanded only at 1 health`).toBe(1);
    }
  });

  it("doubles a per-player minion's health, because an Endeavor game always seats two Agents", () => {
    const perPlayer = minions.find((minion) => minion.hpPerPlayer);
    expect(perPlayer, "the pool prints at least one per-player minion").toBeDefined();
    if (!perPlayer) return;
    expect(minionHealthOf(perPlayer.id, PLAYABLE_CARDS)).toBe(perPlayer.hp * 2);
  });

  it("returns null for a card that is not a minion", () => {
    const nonMinion = cards.find((card) => card.type !== "minion")!;
    expect(minionHealthOf(nonMinion.id, PLAYABLE_CARDS)).toBeNull();
    expect(SIDE_SCHEME_XP).toBe(50);
  });
});
