/**
 * The printed Achievements page, transcribed (ticket 21).
 *
 * Read from Endeavor rulebook v2.2's 200-DPI renders on 2026-12-13: printed p. 13 alone carries the page — the
 * Achievements overview, **Solo Operations**, **Assets**, **Encounters** (Standard/Standard II and Expert/Expert II+),
 * **Modular Sets** and **Realities**. Every block's Decoration medal is transcribed with it: Helicarrier Operations,
 * Tools of the Trade, Combat Distinguished, Combat Veteran, Keeper of the Peace and Victory! (each printed in
 * capitals on its medal; `decoration` below is that name in title case and `printedDecoration` is verbatim).
 *
 * Every line keeps the page's own line as `printedLine` (the small round checkbox the page prints before each goal is
 * presentation, not text, and is not transcribed; Solo Operations print two — one per Agent). Rewards are the page's
 * right-hand column: XP where it prints XP, a Loot Drop tier where it prints an L-tier Drop.
 *
 * Two readings need recording, both settled before this ticket was written:
 *
 * - **Agent #1/#2 checklists are attribution, not scope** (owner, 2026-12-13). Each printed Encounters and Modular
 *   Sets line is one shared goal of the run paying both Agents; the subheading only says whose document it prints on.
 *   The two Modular Sets subsections therefore state the same tier goal twice at different XP (Agent #1's checklist
 *   and Agent #2's): both lines complete together when every set of the tier has been won with in play, each paying
 *   its printed XP to both Agents.
 * - **Winning counts by printed difficulty band × Drop Zone group** (owner, 2026-12-13; the rewards chart's own
 *   equivalence, printed p. 6): Standard is Reality 01 DZ-1..5, Standard II is Reality 01 DZ-6..10 and Reality 02
 *   DZ-1..5 (DZ-6/1 … DZ-10/5), Expert is Reality 02 DZ-6..10 and Reality 03 DZ-1..5, Expert II is Reality 03
 *   DZ-6..10 and Reality 04 DZ-1..5. Printed "Expert II+" is capped at those implemented rows: the Heroic rows the
 *   "+" reaches are not part of this build (design §10). "Any N" lines count wins with repeats (farming a cleared
 *   Drop Zone is printed as allowed, p. 8); "All" lines count distinct encounters of the group — every encounter
 *   the row offers, the DZ-5 group's optional Ronan the Accuser included, because it is launchable there.
 *
 * The Reality lines pay their printed choice — a hero On Leave or the Loot Drop (ticket 22 answers it per Agent in
 * the completing settlement's draft and records it on the payment). Reality 06's line is flavour: no row of
 * this build completes it. The two Solo Operations LMD lines are data with no completion path until ticket 26
 * records a Life Model Decoy use.
 */
import type { PoolAspect } from "./assetPool.js";
import type { LootTier, RealityNumber } from "./realities.js";
import type { ModularTier } from "./modularSets.js";

/** One printed block of the page: a heading, its Decoration medal, and the lines under it. */
export type AchievementBlockId =
  | "solo-operations"
  | "assets"
  | "encounters-standard"
  | "encounters-expert"
  | "modular-sets"
  | "realities";

/** The printed difficulty bands the Encounters lines count wins by (printed p. 6's chart, joined by DZ group). */
export type EncounterAchievementBand = "standard" | "standard-ii" | "expert" | "expert-ii";

/** What completing one line pays, as the page's right-hand column prints it. */
export type AchievementReward =
  | { readonly kind: "xp"; readonly amount: number }
  | { readonly kind: "loot"; readonly lootTier: LootTier }
  | { readonly kind: "loot-or-leave"; readonly lootTier: LootTier }
  | { readonly kind: "saved" };

/** The machine-readable form of one printed line's goal. The rules module evaluates these from the run record. */
export type AchievementGoal =
  | { readonly kind: "first-purchase" }
  | { readonly kind: "first-s-tier-purchase" }
  | { readonly kind: "first-research-and-development" }
  | { readonly kind: "first-recruit" }
  | { readonly kind: "first-learn-aspect" }
  | { readonly kind: "use-lmd" }
  | { readonly kind: "use-advanced-lmd-and-win" }
  | { readonly kind: "collect-all-aspect"; readonly aspect: PoolAspect }
  | {
      readonly kind: "encounter-any";
      readonly band: EncounterAchievementBand;
      readonly group: 1 | 2 | 3 | 4 | 5;
      readonly count: number;
    }
  | {
      readonly kind: "encounter-all";
      readonly band: EncounterAchievementBand;
      readonly group: 1 | 2 | 3 | 4 | 5;
    }
  | { readonly kind: "modular-tier-complete"; readonly tier: ModularTier }
  | { readonly kind: "reality-complete"; readonly reality: RealityNumber };

/** One printed line of p. 13. `scope: "solo"` lines pay each Agent on their own completion (p. 13's two checkboxes). */
export interface AchievementLine {
  /** Stable slug, recorded in payment events and settlement drafts. */
  readonly id: string;
  readonly block: AchievementBlockId;
  /** The line exactly as the page prints it (checkboxes excluded). */
  readonly printedLine: string;
  /** The printed subheading over the group the line sits in, where the page prints one. */
  readonly checklist?: string;
  readonly reward: AchievementReward;
  readonly goal: AchievementGoal;
  /** `"solo"` only under Solo Operations: each Agent completes and is paid separately. Everything else pays both. */
  readonly scope: "solo" | "both";
}

/** One printed block, with its Decoration. */
export interface AchievementBlock {
  readonly id: AchievementBlockId;
  /** The block heading as printed, in capitals. */
  readonly printedTitle: string;
  /** The Decoration's name in title case, as a history sentence prints it. */
  readonly decoration: string;
  /** The Decoration's name exactly as the medal prints it, in capitals. */
  readonly printedDecoration: string;
  /** The small intro sentence the block prints over its lines, where it has one. */
  readonly intro?: string;
}

/** The six blocks of printed p. 13, in the page's reading order (the Encounters heading carries two medals). */
export const ACHIEVEMENT_BLOCKS: readonly AchievementBlock[] = [
  {
    id: "solo-operations",
    printedTitle: "SOLO OPERATIONS",
    decoration: "Helicarrier Operations",
    printedDecoration: "HELICARRIER OPERATIONS",
    intro: "Each agent gains separately upon completion.",
  },
  {
    id: "assets",
    printedTitle: "ASSETS",
    decoration: "Tools of the Trade",
    printedDecoration: "TOOLS OF THE TRADE",
    intro: "Completed Asset Pool Checklists.",
  },
  {
    id: "encounters-standard",
    printedTitle: "ENCOUNTERS",
    decoration: "Combat Distinguished",
    printedDecoration: "COMBAT DISTINGUISHED",
  },
  {
    id: "encounters-expert",
    printedTitle: "ENCOUNTERS",
    decoration: "Combat Veteran",
    printedDecoration: "COMBAT VETERAN",
  },
  {
    id: "modular-sets",
    printedTitle: "MODULAR SETS",
    decoration: "Keeper of the Peace",
    printedDecoration: "KEEPER OF THE PEACE",
  },
  { id: "realities", printedTitle: "REALITIES", decoration: "Victory!", printedDecoration: "VICTORY!" },
];

/** The block a line belongs to, in the page's own structure. */
export const achievementBlockOf = (block: AchievementBlockId): AchievementBlock => {
  const found = ACHIEVEMENT_BLOCKS.find((candidate) => candidate.id === block);
  if (!found) throw new Error(`unreachable: no achievement block ${block}`);
  return found;
};

const line = (
  id: string,
  block: AchievementBlockId,
  printedLine: string,
  reward: AchievementReward,
  goal: AchievementGoal,
  scope: "solo" | "both",
  checklist?: string,
): AchievementLine => ({
  id,
  block,
  printedLine,
  ...(checklist !== undefined ? { checklist } : {}),
  reward,
  goal,
  scope,
});

const xp = (amount: number): AchievementReward => ({ kind: "xp", amount });
const loot = (lootTier: LootTier): AchievementReward => ({ kind: "loot", lootTier });

/** The 48 printed lines of p. 13, in reading order: Solo Operations, Assets, Encounters, Modular Sets, Realities. */
export const ACHIEVEMENT_LINES: readonly AchievementLine[] = [
  // Solo Operations — printed "o o" per line: each Agent gains separately upon completion.
  line(
    "first-purchase",
    "solo-operations",
    "Purchase your first asset from the Helicarrier vendor.",
    loot("L-3"),
    { kind: "first-purchase" },
    "solo",
  ),
  line(
    "first-s-tier-purchase",
    "solo-operations",
    "Purchase your first S-Tier asset from the Helicarrier vendor.",
    loot("L-4"),
    { kind: "first-s-tier-purchase" },
    "solo",
  ),
  line(
    "first-r-and-d-package",
    "solo-operations",
    "Purchase your first R&D Package.",
    loot("L-4"),
    { kind: "first-research-and-development" },
    "solo",
  ),
  line(
    "first-recruit",
    "solo-operations",
    "Recruit your first new Hero.",
    loot("L-4"),
    { kind: "first-recruit" },
    "solo",
  ),
  line(
    "learn-a-new-aspect",
    "solo-operations",
    "Learn a new Aspect.",
    loot("L-4"),
    { kind: "first-learn-aspect" },
    "solo",
  ),
  line("use-a-lmd", "solo-operations", "Use a LMD in an encounter.", loot("L-5"), { kind: "use-lmd" }, "solo"),
  line(
    "use-an-advanced-lmd-and-win",
    "solo-operations",
    "Use an Advanced LMD and Win!",
    loot("L-7"),
    { kind: "use-advanced-lmd-and-win" },
    "solo",
  ),
  // Assets — Completed Asset Pool Checklists: one line per pool Aspect, each at 1,000 XP.
  line(
    "collect-all-basic-assets",
    "assets",
    "Collect all Basic Assets.",
    xp(1000),
    { kind: "collect-all-aspect", aspect: "basic" },
    "both",
  ),
  line(
    "collect-all-protection-assets",
    "assets",
    "Collect all Protection Assets.",
    xp(1000),
    { kind: "collect-all-aspect", aspect: "protection" },
    "both",
  ),
  line(
    "collect-all-leadership-assets",
    "assets",
    "Collect all Leadership Assets.",
    xp(1000),
    { kind: "collect-all-aspect", aspect: "leadership" },
    "both",
  ),
  line(
    "collect-all-aggression-assets",
    "assets",
    "Collect all Aggression Assets.",
    xp(1000),
    { kind: "collect-all-aspect", aspect: "aggression" },
    "both",
  ),
  line(
    "collect-all-justice-assets",
    "assets",
    "Collect all Justice Assets.",
    xp(1000),
    { kind: "collect-all-aspect", aspect: "justice" },
    "both",
  ),
  // Encounters, Agent #1's H.E.R.O. Checklist — STANDARD (Any) and STANDARD II (All).
  line(
    "standard-any-2-dz-1",
    "encounters-standard",
    "Complete Any 2 DZ-1 Encounters",
    xp(150),
    { kind: "encounter-any", band: "standard", group: 1, count: 2 },
    "both",
    "STANDARD (Agent #1 H.E.R.O. Checklist)",
  ),
  line(
    "standard-any-3-dz-2",
    "encounters-standard",
    "Complete Any 3 DZ-2 Encounters",
    xp(250),
    { kind: "encounter-any", band: "standard", group: 2, count: 3 },
    "both",
    "STANDARD (Agent #1 H.E.R.O. Checklist)",
  ),
  line(
    "standard-any-3-dz-3",
    "encounters-standard",
    "Complete Any 3 DZ-3 Encounters",
    xp(350),
    { kind: "encounter-any", band: "standard", group: 3, count: 3 },
    "both",
    "STANDARD (Agent #1 H.E.R.O. Checklist)",
  ),
  line(
    "standard-any-3-dz-4",
    "encounters-standard",
    "Complete Any 3 DZ-4 Encounters",
    xp(450),
    { kind: "encounter-any", band: "standard", group: 4, count: 3 },
    "both",
    "STANDARD (Agent #1 H.E.R.O. Checklist)",
  ),
  line(
    "standard-any-3-dz-5",
    "encounters-standard",
    "Complete Any 3 DZ-5 Encounters",
    xp(550),
    { kind: "encounter-any", band: "standard", group: 5, count: 3 },
    "both",
    "STANDARD (Agent #1 H.E.R.O. Checklist)",
  ),
  line(
    "standard-ii-all-dz-6-1",
    "encounters-standard",
    "Complete All DZ-6/1 Encounters",
    xp(400),
    { kind: "encounter-all", band: "standard-ii", group: 1 },
    "both",
    "STANDARD II (Agent #1 H.E.R.O. Checklist)",
  ),
  line(
    "standard-ii-all-dz-7-2",
    "encounters-standard",
    "Complete All DZ-7/2 Encounters",
    xp(500),
    { kind: "encounter-all", band: "standard-ii", group: 2 },
    "both",
    "STANDARD II (Agent #1 H.E.R.O. Checklist)",
  ),
  line(
    "standard-ii-all-dz-8-3",
    "encounters-standard",
    "Complete All DZ-8/3 Encounters",
    xp(600),
    { kind: "encounter-all", band: "standard-ii", group: 3 },
    "both",
    "STANDARD II (Agent #1 H.E.R.O. Checklist)",
  ),
  line(
    "standard-ii-all-dz-9-4",
    "encounters-standard",
    "Complete All DZ-9/4 Encounters",
    xp(700),
    { kind: "encounter-all", band: "standard-ii", group: 4 },
    "both",
    "STANDARD II (Agent #1 H.E.R.O. Checklist)",
  ),
  line(
    "standard-ii-all-dz-10-5",
    "encounters-standard",
    "Complete All DZ-10/5 Encounters",
    xp(1000),
    { kind: "encounter-all", band: "standard-ii", group: 5 },
    "both",
    "STANDARD II (Agent #1 H.E.R.O. Checklist)",
  ),
  // Encounters, Agent #2's H.E.R.O. Checklist — EXPERT (Any) and EXPERT II+ (All).
  line(
    "expert-any-2-dz-1",
    "encounters-expert",
    "Complete Any 2 DZ-1 Encounters",
    xp(350),
    { kind: "encounter-any", band: "expert", group: 1, count: 2 },
    "both",
    "EXPERT (Agent #2 H.E.R.O. Checklist)",
  ),
  line(
    "expert-any-3-dz-2",
    "encounters-expert",
    "Complete Any 3 DZ-2 Encounters",
    xp(450),
    { kind: "encounter-any", band: "expert", group: 2, count: 3 },
    "both",
    "EXPERT (Agent #2 H.E.R.O. Checklist)",
  ),
  line(
    "expert-any-3-dz-3",
    "encounters-expert",
    "Complete Any 3 DZ-3 Encounters",
    xp(550),
    { kind: "encounter-any", band: "expert", group: 3, count: 3 },
    "both",
    "EXPERT (Agent #2 H.E.R.O. Checklist)",
  ),
  line(
    "expert-any-3-dz-4",
    "encounters-expert",
    "Complete Any 3 DZ-4 Encounters",
    xp(650),
    { kind: "encounter-any", band: "expert", group: 4, count: 3 },
    "both",
    "EXPERT (Agent #2 H.E.R.O. Checklist)",
  ),
  line(
    "expert-any-3-dz-5",
    "encounters-expert",
    "Complete Any 3 DZ-5 Encounters",
    xp(750),
    { kind: "encounter-any", band: "expert", group: 5, count: 3 },
    "both",
    "EXPERT (Agent #2 H.E.R.O. Checklist)",
  ),
  line(
    "expert-ii-all-dz-6-1",
    "encounters-expert",
    "Complete All DZ-6/1 Encounters",
    xp(700),
    { kind: "encounter-all", band: "expert-ii", group: 1 },
    "both",
    "EXPERT II+ (Agent #2 H.E.R.O. Checklist)",
  ),
  line(
    "expert-ii-all-dz-7-2",
    "encounters-expert",
    "Complete All DZ-7/2 Encounters",
    xp(800),
    { kind: "encounter-all", band: "expert-ii", group: 2 },
    "both",
    "EXPERT II+ (Agent #2 H.E.R.O. Checklist)",
  ),
  line(
    "expert-ii-all-dz-8-3",
    "encounters-expert",
    "Complete All DZ-8/3 Encounters",
    xp(900),
    { kind: "encounter-all", band: "expert-ii", group: 3 },
    "both",
    "EXPERT II+ (Agent #2 H.E.R.O. Checklist)",
  ),
  line(
    "expert-ii-all-dz-9-4",
    "encounters-expert",
    "Complete All DZ-9/4 Encounters",
    xp(1000),
    { kind: "encounter-all", band: "expert-ii", group: 4 },
    "both",
    "EXPERT II+ (Agent #2 H.E.R.O. Checklist)",
  ),
  line(
    "expert-ii-all-dz-10-5",
    "encounters-expert",
    "Complete All DZ-10/5 Encounters",
    xp(1000),
    { kind: "encounter-all", band: "expert-ii", group: 5 },
    "both",
    "EXPERT II+ (Agent #2 H.E.R.O. Checklist)",
  ),
  // Modular Sets — Agent #1's checklist (Standard / Standard II) and Agent #2's (Expert / Expert II), one
  // shared tier goal per pair of lines (see the header note).
  line(
    "modular-standard-all-m-1",
    "modular-sets",
    "Complete All M-1 Modular Sets",
    xp(150),
    { kind: "modular-tier-complete", tier: "M-1" },
    "both",
    "STANDARD / STANDARD II (Agent #1 Checklist)",
  ),
  line(
    "modular-standard-all-m-2",
    "modular-sets",
    "Complete All M-2 Modular Sets",
    xp(250),
    { kind: "modular-tier-complete", tier: "M-2" },
    "both",
    "STANDARD / STANDARD II (Agent #1 Checklist)",
  ),
  line(
    "modular-standard-all-m-3",
    "modular-sets",
    "Complete All M-3 Modular Sets",
    xp(350),
    { kind: "modular-tier-complete", tier: "M-3" },
    "both",
    "STANDARD / STANDARD II (Agent #1 Checklist)",
  ),
  line(
    "modular-standard-all-m-4",
    "modular-sets",
    "Complete All M-4 Modular Sets",
    xp(450),
    { kind: "modular-tier-complete", tier: "M-4" },
    "both",
    "STANDARD / STANDARD II (Agent #1 Checklist)",
  ),
  line(
    "modular-standard-all-m-5",
    "modular-sets",
    "Complete All M-5 Modular Sets",
    xp(500),
    { kind: "modular-tier-complete", tier: "M-5" },
    "both",
    "STANDARD / STANDARD II (Agent #1 Checklist)",
  ),
  line(
    "modular-expert-all-m-1",
    "modular-sets",
    "Complete All M-1 Modular Sets",
    xp(300),
    { kind: "modular-tier-complete", tier: "M-1" },
    "both",
    "EXPERT / EXPERT II (Agent #2 Checklist)",
  ),
  line(
    "modular-expert-all-m-2",
    "modular-sets",
    "Complete All M-2 Modular Sets",
    xp(500),
    { kind: "modular-tier-complete", tier: "M-2" },
    "both",
    "EXPERT / EXPERT II (Agent #2 Checklist)",
  ),
  line(
    "modular-expert-all-m-3",
    "modular-sets",
    "Complete All M-3 Modular Sets",
    xp(700),
    { kind: "modular-tier-complete", tier: "M-3" },
    "both",
    "EXPERT / EXPERT II (Agent #2 Checklist)",
  ),
  line(
    "modular-expert-all-m-4",
    "modular-sets",
    "Complete All M-4 Modular Sets",
    xp(900),
    { kind: "modular-tier-complete", tier: "M-4" },
    "both",
    "EXPERT / EXPERT II (Agent #2 Checklist)",
  ),
  line(
    "modular-expert-all-m-5",
    "modular-sets",
    "Complete All M-5 Modular Sets",
    xp(1000),
    { kind: "modular-tier-complete", tier: "M-5" },
    "both",
    "EXPERT / EXPERT II (Agent #2 Checklist)",
  ),
  // Realities — completing a Reality: On Leave instead of the Drop, from ticket 22.
  line(
    "reality-01-complete",
    "realities",
    "#01 Send A Hero On Leave, or L-6 Drop",
    { kind: "loot-or-leave", lootTier: "L-6" },
    { kind: "reality-complete", reality: 1 },
    "both",
  ),
  line(
    "reality-02-complete",
    "realities",
    "#02 Send A Hero On Leave, or L-6 Drop",
    { kind: "loot-or-leave", lootTier: "L-6" },
    { kind: "reality-complete", reality: 2 },
    "both",
  ),
  line(
    "reality-03-complete",
    "realities",
    "#03 Send A Hero On Leave, or L-6 Drop",
    { kind: "loot-or-leave", lootTier: "L-6" },
    { kind: "reality-complete", reality: 3 },
    "both",
  ),
  line(
    "reality-04-complete",
    "realities",
    "#04 Send A Hero On Leave, or L-7 Drop",
    { kind: "loot-or-leave", lootTier: "L-7" },
    { kind: "reality-complete", reality: 4 },
    "both",
  ),
  line(
    "reality-05-complete",
    "realities",
    "#05 Send A Hero On Leave, or L-7 Drop",
    { kind: "loot-or-leave", lootTier: "L-7" },
    { kind: "reality-complete", reality: 5 },
    "both",
  ),
  line(
    "reality-06-complete",
    "realities",
    "#06 THE MULTIVERSE IS SAVED! ...(Or is it?)",
    { kind: "saved" },
    { kind: "reality-complete", reality: 6 },
    "both",
  ),
];

/** The lines of one block, in printed order. */
export const achievementLinesOfBlock = (block: AchievementBlockId): readonly AchievementLine[] =>
  ACHIEVEMENT_LINES.filter((candidate) => candidate.block === block);

/** One printed line by its stable id, or undefined for an id the page does not print. */
export const achievementLineOf = (lineId: string): AchievementLine | undefined =>
  ACHIEVEMENT_LINES.find((candidate) => candidate.id === lineId);
