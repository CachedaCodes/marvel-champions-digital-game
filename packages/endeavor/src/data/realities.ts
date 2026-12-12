/**
 * The Reality × Drop Zone map: all 60 rows of the Endeavor campaign.
 *
 * Two printed pages settle it, and they say different things on purpose:
 *
 * - **The rewards chart (rulebook v2.2, printed p. 6)** prints, for every Reality and every DZ, a difficulty, an XP
 *   award and three Loot Tiers. That is `REALITIES` below, one literal row per printed line.
 * - **The H.E.R.O. document (printed pp. 9A–9B)** prints which encounters a DZ offers. It prints five lists, not ten:
 *   DZ-6 offers DZ-1's encounters, DZ-7 DZ-2's, DZ-8 DZ-3's, DZ-9 DZ-4's and DZ-10 DZ-5's. `ENCOUNTER_GROUPS` keeps
 *   those five lists and `encounterGroupOf` maps a DZ to one, so the equivalence is a rule in one place rather than ten
 *   copied lists that could drift apart.
 * - The same document's middle influence column is printed `DZ 4/5` (Tier B) and `DZ 9/10` (Tier S): one checkbox
 *   either DZ may fill. `INFLUENCE_SLOTS` records those as two acceptable DZ numbers, never as an invented DZ id.
 *
 * Realities 01–03 and Reality 04's first five rows are implemented in this build; every later row is present but marked
 * `implemented: false`, so the map can show the whole campaign without offering a game the build cannot run. Whether a run
 * may play an implemented row is a separate, per-run question (`realityOpenFor`): Reality 01 is where the campaign starts,
 * and a later Reality opens once both Agents have recruited a hero there (printed pp. 7–8).
 */

/** Which Reality a row belongs to. The rewards chart prints them 1–6, in this order. */
export type RealityNumber = 1 | 2 | 3 | 4 | 5 | 6;

/** Which Drop Zone a row is. Every Reality has ten (the H.E.R.O. document's columns). */
export type DropZoneNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** The Hero-Tier band a DZ belongs to: Tier-C heroes use DZ-1..3, Tier-B DZ-4..5, Tier-A DZ-6..8, Tier-S DZ-9..10. */
export type InfluenceTier = "C" | "B" | "A" | "S";

/**
 * The difficulty a printed row names. `Standard II` and `Expert II` are The Hood's alternative Standard and Expert
 * encounter sets (the rulebook's own pointer, printed p. 6: "refer to the added cards from The Hood expansion pack");
 * Heroic I–III are the rulebook's escalating Heroic variants, whose difference from the official Heroic rule is recorded
 * as an open question in `docs/endeavor-mode-design.md` §10 and is not launched in this slice.
 */
export type EndeavorDifficulty =
  | "standard"
  | "standard-ii"
  | "expert"
  | "expert-ii"
  | "heroic-i"
  | "heroic-ii"
  | "heroic-iii";

/** One Loot Drop tier, as the rulebook prints it (L-1 through L-8; the D6 Analog Chart on printed p. 5). */
export type LootTier = "L-1" | "L-2" | "L-3" | "L-4" | "L-5" | "L-6" | "L-7" | "L-8";

/** One printed row of the rewards chart: what a victory in that Reality and DZ awards. */
export interface RealityDropZone {
  readonly reality: RealityNumber;
  readonly dz: DropZoneNumber;
  readonly tier: InfluenceTier;
  readonly difficulty: EndeavorDifficulty;
  readonly xp: number;
  /** The three Loot Drops, in the chart's printed order. */
  readonly loot: readonly [LootTier, LootTier, LootTier];
}

/** One Reality: its printed number and the Earth it is, with its ten reward rows. */
export interface RealityRow {
  readonly number: RealityNumber;
  readonly earth: string;
  readonly name: string;
  readonly dzs: readonly RealityDropZone[];
}

/** The encounters one DZ offers, as the H.E.R.O. document prints them. */
export interface EncounterGroup {
  /** The group's printed DZ, 1–5 (DZ-6 carries group 1, and so on). */
  readonly dz: 1 | 2 | 3 | 4 | 5;
  readonly scenarioIds: readonly string[];
  /** An encounter the document prints as optional (DZ-5's Ronan the Accuser). */
  readonly optionalScenarioIds: readonly string[];
}

/** A row of the map with its encounters resolved: the shape the client reads. */
export interface DropZoneRecord extends RealityDropZone {
  /** The group whose encounters this DZ offers: `DZ-6` → `1`, `DZ-10` → `5`. */
  readonly encounterGroup: 1 | 2 | 3 | 4 | 5;
  readonly scenarioIds: readonly string[];
  readonly optionalScenarioIds: readonly string[];
  /** Whether this build implements the row (Realities 01–03 whole, Reality 04 DZ-1..5). */
  readonly implemented: boolean;
}

/**
 * The Drop Zones this build implements, Reality by Reality. The build covers the campaign's Standard, Standard II, Expert
 * and Expert II rows; the rest of the chart prints only the Heroic variants, which are out of scope (design §10, owner
 * decision 2026-12-12). Reality 04 is the case that needs per-row support: its DZ-1..5 are Expert II and its DZ-6..10 are
 * Heroic I.
 */
export const IMPLEMENTED_DZS: Readonly<Record<RealityNumber, readonly DropZoneNumber[]>> = {
  1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  2: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  3: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  4: [1, 2, 3, 4, 5],
  5: [],
  6: [],
};

/** The Realities this build implements at all (at least one Drop Zone). Reality 01 is open from Suit-Up. */
export const IMPLEMENTED_REALITIES: readonly RealityNumber[] = ([1, 2, 3, 4, 5, 6] as const).filter(
  (reality) => IMPLEMENTED_DZS[reality].length > 0,
);

/** The five printed encounter lists (H.E.R.O. document, printed pp. 9A–9B). Names are the document's; the ids are the
 * game's scenarios. Two of the document's lines are printed with their Collector shorthand:
 * "Collector #2: E.T.M." is Escape the Museum and "Collector #1: I.T.M." is Infiltrate the Museum.
 */
export const ENCOUNTER_GROUPS: Readonly<Record<1 | 2 | 3 | 4 | 5, EncounterGroup>> = {
  1: {
    dz: 1,
    scenarioIds: ["risky-business", "rhino", "breakout"],
    optionalScenarioIds: [],
  },
  2: {
    dz: 2,
    scenarioIds: ["absorbing-man", "crossbones", "sandman", "sinister-six", "taskmaster", "the-hood"],
    optionalScenarioIds: [],
  },
  3: {
    dz: 3,
    scenarioIds: ["brotherhood-of-badoon", "ebony-maw", "klaw", "kang", "ultron", "venom"],
    optionalScenarioIds: [],
  },
  4: {
    dz: 4,
    scenarioIds: ["escape-the-museum", "hela", "mutagen-formula", "mysterio", "tower-defense", "zola"],
    optionalScenarioIds: [],
  },
  5: {
    dz: 5,
    scenarioIds: ["infiltrate-the-museum", "loki", "nebula", "red-skull", "thanos", "venom-goblin"],
    optionalScenarioIds: ["ronan-the-accuser"],
  },
};

/**
 * The modular sets each printed encounter brings (the game's own `Scenario.recommendedModularSetIds`, transcribed here
 * because the mode package does not read the scenario records). The rulebook's first-play rule is "the recommended
 * modular sets only", so this is exactly the list a launch must send; where a scenario requires three sets the reward
 * sets choose two of them. A client data test compares every entry with the app's scenario records, so the two cannot
 * drift apart.
 */
export const ENCOUNTER_MODULAR_SETS: Readonly<Record<string, readonly string[]>> = {
  // Tier-C influence (DZ-1..3).
  "risky-business": ["power_drain"],
  rhino: ["bomb_scare"],
  breakout: [],
  "absorbing-man": ["hydra_patrol"],
  crossbones: ["hydra_assault", "weap_master", "legions_of_hydra"],
  sandman: ["down_to_earth"],
  "sinister-six": [],
  taskmaster: ["weap_master"],
  "the-hood": [],
  "brotherhood-of-badoon": ["band_of_badoon"],
  "ebony-maw": ["armies_of_titan", "black_order"],
  klaw: ["masters_of_evil"],
  kang: ["temporal"],
  ultron: ["under_attack"],
  venom: ["down_to_earth"],
  // Tier-B influence (DZ-4..5).
  "escape-the-museum": ["menagerie_medley"],
  hela: ["legions_of_hel", "frost_giants"],
  "mutagen-formula": ["goblin_gimmicks"],
  mysterio: ["whispers_of_paranoia"],
  "tower-defense": ["armies_of_titan"],
  zola: ["under_attack"],
  "infiltrate-the-museum": ["menagerie_medley"],
  loki: ["enchantress", "frost_giants"],
  nebula: ["space_pirates"],
  "red-skull": ["hydra_assault", "hydra_patrol"],
  thanos: ["black_order", "children_of_thanos"],
  "venom-goblin": ["goblin_gear"],
  "ronan-the-accuser": ["kree_militant"],
};

/** The encounter group a DZ carries: DZ-1..5 are their own, DZ-6..10 repeat DZ-1..5. */
export function encounterGroupOf(dz: DropZoneNumber): 1 | 2 | 3 | 4 | 5 {
  return (dz <= 5 ? dz : dz - 5) as 1 | 2 | 3 | 4 | 5;
}

/** The Hero-Tier band a DZ's influence slot belongs to (H.E.R.O. document columns). */
export function influenceTierOf(dz: DropZoneNumber): InfluenceTier {
  if (dz <= 3) return "C";
  if (dz <= 5) return "B";
  if (dz <= 8) return "A";
  return "S";
}

/** Whether a row prints one of the Heroic variants, which this build does not run (design §10, owner decision 2026-12-12). */
export function isHeroicDifficulty(difficulty: EndeavorDifficulty): boolean {
  return difficulty.startsWith("heroic-");
}

/**
 * One influence slot in a Tier's column: the DZ number, or the two the printed `4/5`-style middle slot accepts.
 * `dzs` is a list because the rulebook prints an either/or there, not a hybrid Drop Zone.
 */
export interface InfluenceSlot {
  readonly tier: InfluenceTier;
  /** 1, 2 or 3: the slot's position in its column, left to right. */
  readonly slot: 1 | 2 | 3;
  /** The DZ numbers that may fill it, in printed order. Tier B/C/S's middle slot lists two. */
  readonly dzs: readonly DropZoneNumber[];
}

/**
 * The four influence columns, three slots each (H.E.R.O. document, printed pp. 9A–9B). Tier B's middle slot is printed
 * `DZ 4/5` and Tier S's `DZ 9/10`: either DZ may mark that checkbox, which the slice models as two acceptable numbers
 * on one slot rather than as a new DZ.
 */
export const INFLUENCE_SLOTS: readonly InfluenceSlot[] = [
  { tier: "C", slot: 1, dzs: [1] },
  { tier: "C", slot: 2, dzs: [2] },
  { tier: "C", slot: 3, dzs: [3] },
  { tier: "B", slot: 1, dzs: [4] },
  { tier: "B", slot: 2, dzs: [4, 5] },
  { tier: "B", slot: 3, dzs: [5] },
  { tier: "A", slot: 1, dzs: [6] },
  { tier: "A", slot: 2, dzs: [7] },
  { tier: "A", slot: 3, dzs: [8] },
  { tier: "S", slot: 1, dzs: [9] },
  { tier: "S", slot: 2, dzs: [9, 10] },
  { tier: "S", slot: 3, dzs: [10] },
];

/**
 * The Loot Drop a Tier's influence checkbox offers instead of a reveal (H.E.R.O. document, printed pp. 7 and 9A):
 * L-2 for a Tier-C box, L-3 for Tier B, L-4 for Tier A, L-5 for Tier S. Allowed only while a hero influence card of the
 * target tier has already been collected.
 */
export const INFLUENCE_LOOT_TIER: Readonly<Record<InfluenceTier, LootTier>> = {
  C: "L-2",
  B: "L-3",
  A: "L-4",
  S: "L-5",
};

/** The tier whose heroes a checkbox of `tier` reveals: C→B, B→A, A→S, S→C of the following Reality. */
export function nextInfluenceTierOf(tier: InfluenceTier): InfluenceTier {
  switch (tier) {
    case "C":
      return "B";
    case "B":
      return "A";
    case "A":
      return "S";
    case "S":
      return "C";
  }
}

/**
 * The H.E.R.O. cell a completed `tier` recruits into: the next tier of the same Reality, or the next Reality's Tier C
 * after Tier S. Null past Reality 06's Tier S, where the campaign has no next cell.
 */
export function nextInfluenceCellOf(
  reality: RealityNumber,
  tier: InfluenceTier,
): { readonly reality: RealityNumber; readonly tier: InfluenceTier } | null {
  const nextTier = nextInfluenceTierOf(tier);
  if (tier !== "S") return { reality, tier: nextTier };
  if (reality >= 6) return null;
  return { reality: (reality + 1) as RealityNumber, tier: "C" };
}

/**
 * The checkboxes one DZ may fill, in the order it fills them: its own printed slot first, then the shared middle slot
 * that accepts either DZ (`DZ 4/5` in Tier B, `DZ 9/10` in Tier S). Tier C and Tier A have no shared slot.
 */
export function slotsMatchingDz(tier: InfluenceTier, dz: DropZoneNumber): readonly InfluenceSlot[] {
  return INFLUENCE_SLOTS.filter((slot) => slot.tier === tier && slot.dzs.includes(dz)).sort(
    // The DZ's own printed box first, then the shared middle box that either DZ may fill.
    (left, right) => left.dzs.length - right.dzs.length,
  );
}

/** One reward row as the chart prints it, without repeating the Reality: `[dz, difficulty, xp, loot]`. */
type PrintedRow = readonly [DropZoneNumber, EndeavorDifficulty, number, readonly [LootTier, LootTier, LootTier]];

/**
 * The rewards chart, Reality by Reality (printed p. 6), read left to right and top to bottom. Kept as one literal per
 * printed line so a reviewer can check it against the page without following a formula.
 */
const PRINTED_REWARDS: Readonly<Record<RealityNumber, readonly PrintedRow[]>> = {
  1: [
    [1, "standard", 200, ["L-2", "L-1", "L-1"]],
    [2, "standard", 250, ["L-2", "L-2", "L-1"]],
    [3, "standard", 300, ["L-3", "L-2", "L-2"]],
    [4, "standard", 400, ["L-4", "L-3", "L-2"]],
    [5, "standard", 500, ["L-4", "L-4", "L-3"]],
    [6, "standard-ii", 300, ["L-4", "L-2", "L-2"]],
    [7, "standard-ii", 350, ["L-4", "L-3", "L-2"]],
    [8, "standard-ii", 400, ["L-4", "L-3", "L-3"]],
    [9, "standard-ii", 500, ["L-5", "L-4", "L-3"]],
    [10, "standard-ii", 600, ["L-5", "L-5", "L-4"]],
  ],
  2: [
    [1, "standard-ii", 300, ["L-4", "L-2", "L-2"]],
    [2, "standard-ii", 350, ["L-4", "L-3", "L-2"]],
    [3, "standard-ii", 400, ["L-4", "L-3", "L-3"]],
    [4, "standard-ii", 500, ["L-5", "L-4", "L-3"]],
    [5, "standard-ii", 600, ["L-5", "L-5", "L-4"]],
    [6, "expert", 400, ["L-4", "L-3", "L-3"]],
    [7, "expert", 450, ["L-5", "L-4", "L-3"]],
    [8, "expert", 500, ["L-5", "L-4", "L-4"]],
    [9, "expert", 600, ["L-6", "L-5", "L-4"]],
    [10, "expert", 700, ["L-6", "L-6", "L-4"]],
  ],
  3: [
    [1, "expert", 400, ["L-4", "L-3", "L-3"]],
    [2, "expert", 450, ["L-5", "L-4", "L-3"]],
    [3, "expert", 500, ["L-5", "L-4", "L-4"]],
    [4, "expert", 600, ["L-6", "L-5", "L-4"]],
    [5, "expert", 700, ["L-6", "L-6", "L-4"]],
    [6, "expert-ii", 500, ["L-5", "L-4", "L-4"]],
    [7, "expert-ii", 550, ["L-5", "L-5", "L-4"]],
    [8, "expert-ii", 650, ["L-5", "L-5", "L-5"]],
    [9, "expert-ii", 750, ["L-6", "L-5", "L-5"]],
    [10, "expert-ii", 850, ["L-6", "L-6", "L-5"]],
  ],
  4: [
    [1, "expert-ii", 500, ["L-5", "L-4", "L-4"]],
    [2, "expert-ii", 550, ["L-5", "L-5", "L-4"]],
    [3, "expert-ii", 650, ["L-5", "L-5", "L-5"]],
    [4, "expert-ii", 750, ["L-6", "L-5", "L-5"]],
    [5, "expert-ii", 850, ["L-6", "L-6", "L-5"]],
    [6, "heroic-i", 600, ["L-6", "L-5", "L-4"]],
    [7, "heroic-i", 650, ["L-6", "L-5", "L-5"]],
    [8, "heroic-i", 800, ["L-6", "L-6", "L-5"]],
    [9, "heroic-i", 900, ["L-7", "L-6", "L-6"]],
    [10, "heroic-i", 1000, ["L-7", "L-6", "L-6"]],
  ],
  5: [
    [1, "heroic-i", 600, ["L-6", "L-5", "L-4"]],
    [2, "heroic-i", 650, ["L-6", "L-5", "L-5"]],
    [3, "heroic-i", 800, ["L-6", "L-6", "L-5"]],
    [4, "heroic-i", 900, ["L-7", "L-6", "L-6"]],
    [5, "heroic-i", 1000, ["L-7", "L-6", "L-6"]],
    [6, "heroic-ii", 700, ["L-6", "L-6", "L-5"]],
    [7, "heroic-ii", 750, ["L-7", "L-6", "L-6"]],
    [8, "heroic-ii", 900, ["L-8", "L-7", "L-6"]],
    [9, "heroic-ii", 1000, ["L-8", "L-7", "L-7"]],
    [10, "heroic-ii", 1000, ["L-8", "L-8", "L-7"]],
  ],
  6: [
    [1, "heroic-ii", 700, ["L-6", "L-6", "L-5"]],
    [2, "heroic-ii", 750, ["L-7", "L-6", "L-6"]],
    [3, "heroic-ii", 900, ["L-8", "L-7", "L-6"]],
    [4, "heroic-ii", 1000, ["L-8", "L-7", "L-7"]],
    [5, "heroic-ii", 1000, ["L-8", "L-8", "L-7"]],
    [6, "heroic-iii", 1000, ["L-6", "L-6", "L-6"]],
    [7, "heroic-iii", 1000, ["L-7", "L-6", "L-6"]],
    [8, "heroic-iii", 1000, ["L-8", "L-7", "L-6"]],
    [9, "heroic-iii", 1000, ["L-8", "L-7", "L-7"]],
    [10, "heroic-iii", 1000, ["L-8", "L-8", "L-8"]],
  ],
};

/** The six Realities, in printed order, each with its ten reward rows. */
export const REALITIES: readonly RealityRow[] = (
  [
    [1, "Earth-616", "Reality 01"],
    [2, "Earth-1610", "Reality 02"],
    [3, "Earth-8311", "Reality 03"],
    [4, "Earth-982", "Reality 04"],
    [5, "Earth-1815", "Reality 05"],
    [6, "Earth-4321", "Reality 06"],
  ] as const
).map(([number, earth, name]) => ({
  number,
  earth,
  name,
  dzs: PRINTED_REWARDS[number].map(([dz, difficulty, xp, loot]) => ({
    reality: number,
    dz,
    tier: influenceTierOf(dz),
    difficulty,
    xp,
    loot,
  })),
}));

/** Whether this build implements a Reality × DZ. A row in an implemented Reality may still be closed to a given run. */
export function isImplementedDropZone(reality: number, dz: number): boolean {
  const implemented: readonly DropZoneNumber[] | undefined = IMPLEMENTED_DZS[reality as RealityNumber];
  return implemented !== undefined && implemented.some((candidate) => candidate === dz);
}

/**
 * Whether this build implements every checkbox of a Reality × tier: each of the tier's three printed slots must be
 * fillable by an implemented DZ (Tier B's middle slot accepts `DZ 4` or `DZ 5`, Tier S's `DZ 9` or `DZ 10`). A tier that
 * fails this can never reach three boxes, so the campaign's next step never asks a run to play it.
 */
export function isImplementedTier(reality: RealityNumber, tier: InfluenceTier): boolean {
  return INFLUENCE_SLOTS.filter((slot) => slot.tier === tier).every((slot) =>
    slot.dzs.some((dz) => isImplementedDropZone(reality, dz)),
  );
}

/**
 * Every one of the 60 rows, with its encounters resolved through `ENCOUNTER_GROUPS` and its build availability. This is
 * the array the map draws and the launch rules read.
 */
export const DROP_ZONES: readonly DropZoneRecord[] = REALITIES.flatMap((reality) =>
  reality.dzs.map((row) => {
    const group = encounterGroupOf(row.dz);
    return {
      ...row,
      encounterGroup: group,
      scenarioIds: ENCOUNTER_GROUPS[group].scenarioIds,
      optionalScenarioIds: ENCOUNTER_GROUPS[group].optionalScenarioIds,
      implemented: isImplementedDropZone(row.reality, row.dz),
    };
  }),
);

/** The row for one Reality × DZ, or undefined for a pair the chart does not print. */
export function dropZoneOf(reality: number, dz: number): DropZoneRecord | undefined {
  return DROP_ZONES.find((row) => row.reality === reality && row.dz === dz);
}
