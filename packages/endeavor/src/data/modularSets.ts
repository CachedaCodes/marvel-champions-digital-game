/**
 * Endeavor's modular sets: the five M tiers, their rewards, and which game encounter set belongs to which tier.
 *
 * The rulebook prints two things that this file joins:
 *
 * - **The rewards** (printed p. 6): M-1 +25 XP and an L-1 Drop, M-2 +50 / L-2, M-3 +75 / L-2, M-4 +100 / L-3 and
 *   M-5 +125 / L-4. Only the two highest-tier sets count when an encounter brings more than two.
 * - **The checklist** (H.E.R.O. document, printed pp. 9A–9B): the sets themselves, grouped M-1 through M-5.
 *
 * The checklist prints card names while the game knows encounter-set ids, so the entries below are ids. Two spellings
 * are the checklist's own and need the game's form: "Goblin Gimmick" is `goblin_gimmicks` and "Master of Time" is `mot`.
 * "Wrecking Crew" is the *modular* set (`wrecking_crew_modular`, The Hood), not the Wrecking Crew scenario pack's four
 * villain sets. The client's data test checks every id against the app's encounter-set pool, so a typo fails loudly.
 */
import type { LootTier } from "./realities.js";

/** The five modular-set tiers the rulebook prints. */
export type ModularTier = "M-1" | "M-2" | "M-3" | "M-4" | "M-5";

/** What one M tier adds to a settled victory. */
export interface ModularTierReward {
  readonly tier: ModularTier;
  readonly xp: number;
  readonly loot: LootTier;
}

/** The rewards chart's modular-set rows (printed p. 6), in tier order. */
export const MODULAR_TIER_REWARDS: readonly ModularTierReward[] = [
  { tier: "M-1", xp: 25, loot: "L-1" },
  { tier: "M-2", xp: 50, loot: "L-2" },
  { tier: "M-3", xp: 75, loot: "L-2" },
  { tier: "M-4", xp: 100, loot: "L-3" },
  { tier: "M-5", xp: 125, loot: "L-4" },
];

/** The checklist's sets, one list per tier. */
const CHECKLIST: Readonly<Record<ModularTier, readonly string[]>> = {
  "M-1": [
    "bomb_scare",
    "brothers_grimm",
    "city_in_chaos",
    "down_to_earth",
    "goblin_gimmicks",
    "power_stone",
    "streets_of_mayhem",
  ],
  "M-2": [
    "exper_weapon",
    "hydra_assault",
    "power_drain",
    "ransacked_armory",
    "running_interference",
    "under_attack",
    "weap_master",
    "whispers_of_paranoia",
  ],
  "M-3": [
    "armies_of_titan",
    "band_of_badoon",
    "beasty_boys",
    "enchantress",
    "guerrilla_tactics",
    "hydra_patrol",
    "mot",
    "mister_hyde",
    "personal_nightmare",
    "temporal",
    "state_of_emergency",
  ],
  "M-4": [
    "a_mess_of_things",
    "children_of_thanos",
    "crossfire_crew",
    "galactic_artifacts",
    "goblin_gear",
    "legions_of_hel",
    "masters_of_evil",
    "sinister_syndicate",
    "space_pirates",
    "symbiotic_strength",
    "black_order",
  ],
  "M-5": [
    "anachronauts",
    "the_doomsday_chair",
    "frost_giants",
    "infinity_gauntlet",
    "kree_militant",
    "legions_of_hydra",
    "menagerie_medley",
    "osborn_tech",
    "sinister_assault",
    "wrecking_crew_modular",
  ],
};

/** Every checklist entry with its tier: one entry per set, which the data test pins. */
export const MODULAR_SET_TIERS: ReadonlyMap<string, ModularTier> = new Map(
  (Object.entries(CHECKLIST) as [ModularTier, readonly string[]][]).flatMap(([tier, ids]) =>
    ids.map((id) => [id, tier] as const),
  ),
);

/** The tier a game encounter set belongs to, or null for a set Endeavor's checklist does not print. */
export function modularTierOf(setId: string): ModularTier | null {
  return MODULAR_SET_TIERS.get(setId) ?? null;
}

/** The reward row for a tier. */
export function modularRewardOf(tier: ModularTier): ModularTierReward {
  const reward = MODULAR_TIER_REWARDS.find((entry) => entry.tier === tier);
  if (!reward) throw new Error(`no reward row for ${tier}`);
  return reward;
}

/** A set's tier as a sortable number: 1–5, or 0 for a set the checklist does not print. */
const rankOf = (setId: string): number => {
  const tier = modularTierOf(setId);
  return tier === null ? 0 : Number(tier.slice("M-".length));
};

/**
 * The pair the launch dialog offers as its default selection: the two highest-tiered sets, in tier order (highest first).
 * It is only a **default**: the rulebook gives the choice to the players ("rewards ... from 2 of those sets (of your
 * choice)"), so the launch records the chosen `rewardModularSetIds` and the settlement pays exactly that list. Nothing in
 * the payout re-ranks it through here.
 *
 * A set outside the checklist ranks below every tier and only counts when fewer than two printed sets are in play.
 */
export function rewardModularSetsOf(setIds: readonly string[]): readonly string[] {
  return [...setIds].sort((a, b) => rankOf(b) - rankOf(a)).slice(0, 2);
}

/**
 * The XP and Loot a list of modular sets adds: the sum of the reward rows of exactly the sets given, which must already be
 * the ones whose rewards count (the launch's chosen reward sets). A set outside the checklist contributes nothing.
 */
export function modularRewardFor(setIds: readonly string[]): {
  readonly xp: number;
  readonly loot: readonly LootTier[];
  readonly counted: readonly string[];
} {
  const counted = setIds.filter((id) => modularTierOf(id) !== null);
  const rewards = counted
    .map((id) => modularTierOf(id))
    .filter((tier): tier is ModularTier => tier !== null)
    .map((tier) => modularRewardOf(tier));
  return {
    xp: rewards.reduce((total, reward) => total + reward.xp, 0),
    loot: rewards.map((reward) => reward.loot),
    counted,
  };
}
