/**
 * The shared Clearance document, transcribed (ticket 20).
 *
 * Read from Endeavor rulebook v2.2's 200-DPI renders on 2026-12-13: printed p. 11 (the overview, the set-aside
 * deck list and the Life Model Decoy rules), printed p. 12 (the document itself: four columns × ten ranks), and
 * printed p. 2 for the set-aside rule — "One of each card is set aside and not added to the asset pool (unless
 * multiples exist)".
 *
 * ## The columns
 *
 * Printed p. 12 heads its columns by Aspect colour: THE COMMANDER (Leadership, teal), THE CAVALRY (Protection,
 * green), THE INFILTRATOR (Justice, yellow) and THE TACTICIAN (Aggression, red). A column's cards are not all of
 * that Aspect — Basics are sprinkled through the Cavalry and Tactician columns, and the Tactician's rank-03 card
 * is a Justice card — so the column is a Specialization (GLOSSARY), and the Aspect is only its printed colour.
 * `specializationAspectOf` is that colour and nothing more.
 *
 * ## What each rank grants
 *
 * Rank 01 is START. Ranks 02, 03, 04, 06, 07 and 08 each name one fixed card: the set-aside copy enters the
 * claimer's Inventory (see `CLEARANCE_SET_ASIDE_CARDS` below). Rank 05 is where the four columns converge on the
 * Life Model Decoy box: it grants no card, only that Agent's LMD access, per Agent (printed p. 11: "you may
 * cross-off the first checkbox (depending on agent #)"; a second arrival through a separate column grants the
 * Advanced models). Ranks 09 and 10 grant a Mastery Unit each, not a card.
 *
 * ## Spelling resolutions
 *
 * Two cells needed the pool page to settle the name. The Cavalry's rank-02 cell prints only a vertical "Vest"
 * over the armoured figure: it is the Armored Vest, the one Protection card of the set-aside list no other cell
 * grants. And the Tactician's rank-04 cell spells "Government Liaison" where printed p. 11 and the pool page
 * spell "Government Liason": both name the one pool entry `27054`, which is what the id below resolves to, so the
 * catalogue's spelling (kept verbatim in `assetPool.ts`) is the name a claimed copy carries.
 *
 * ## The set-aside deck is not the Supply
 *
 * Printed p. 11 sets one copy of each of the 24 cards aside, grouped by the card's own Aspect: Basics 7,
 * Leadership 5, Justice 8, Protection 3, Aggression 1. Printed p. 14's quantities are already post-set-aside
 * (printed p. 2), which is why fifteen of the 24 print `0` in the pool and nine keep pool copies: claiming a rank
 * takes the set-aside copy and never decrements a Supply bucket. The 24 ids below are exactly the cards the four
 * columns grant between them (asserted by the data test), each once.
 */
import { cardId, type CardId } from "@mc/content";
import type { PoolAspect } from "./assetPool.js";

/** One of the document's four columns: the Specialization an Agent may follow (GLOSSARY). */
export type Specialization = "commander" | "cavalry" | "infiltrator" | "tactician";

/** The four Specializations in the order printed p. 12 heads them, left to right. */
export const SPECIALIZATIONS: readonly Specialization[] = ["commander", "cavalry", "infiltrator", "tactician"];

/** The Aspect whose colour heads each column (printed pp. 11–12); the column's cards are not all of it. */
const SPECIALIZATION_ASPECT: Readonly<Record<Specialization, PoolAspect>> = {
  commander: "leadership",
  cavalry: "protection",
  infiltrator: "justice",
  tactician: "aggression",
};

/** The Aspect printed over a Specialization's column. */
export const specializationAspectOf = (specialization: Specialization): PoolAspect =>
  SPECIALIZATION_ASPECT[specialization];

/**
 * An Agent's Life Model Decoy access (printed p. 11): none before rank 05, standard after reaching it through
 * one Specialization, and advanced — replacing standard, never beside it — after reaching it through a second.
 */
export type LmdAccess = "none" | "standard" | "advanced";

/** One of the document's ten ranks. Rank 01 is START: everyone begins there and it is never claimed. */
export type ClearanceRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** The ten ranks in printed order. */
export const CLEARANCE_RANKS: readonly ClearanceRank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** What claiming a rank costs, in XP (printed p. 12's rank boxes): 01 START, 02: 250, 03: 500, 04: 750, 05–08: 1,000, 09–10: 10,000. */
export const CLEARANCE_RANK_COSTS: Readonly<Record<ClearanceRank, number>> = {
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
};

/** The XP price of one rank. */
export const clearanceCostOf = (rank: ClearanceRank): number => CLEARANCE_RANK_COSTS[rank];

/** What one cell of the document grants: nothing at the start, a set-aside card, LMD access, or a Mastery Unit. */
export type ClearanceReward =
  | { readonly kind: "start" }
  | { readonly kind: "card"; readonly cardId: CardId }
  | { readonly kind: "lmd" }
  | { readonly kind: "mastery-unit" };

const card = (id: string): ClearanceReward => ({ kind: "card", cardId: cardId(id) });
const LMD: ClearanceReward = { kind: "lmd" };
const MASTERY: ClearanceReward = { kind: "mastery-unit" };

/**
 * The fixed grant of every cell, by Specialization then rank: printed p. 12 read column by column. Each card id
 * is the lowest printing's id, the Asset Pool's own convention (`assetPool.ts`), so a claimed copy resolves to
 * exactly one pool entry — its Card Tier and printed name come from there.
 */
const COLUMN_REWARDS: Readonly<Record<Specialization, Readonly<Record<ClearanceRank, ClearanceReward>>>> = {
  commander: {
    1: { kind: "start" },
    2: card("01069"), // Get Ready
    3: card("23016"), // Command Team
    4: card("01073"), // The Triskelion
    5: LMD,
    6: card("21011"), // Captain America
    7: card("01067"), // Maria Hill
    8: card("01084"), // Nick Fury
    9: MASTERY,
    10: MASTERY,
  },
  cavalry: {
    1: { kind: "start" },
    2: card("01081"), // Armored Vest (the cell prints a vertical "Vest"; see the header note)
    3: card("01080"), // Med Team
    4: card("27055"), // Sky Destroyer
    5: LMD,
    6: card("01075"), // Black Widow
    7: card("04020"), // War Machine
    8: card("01083"), // Mockingbird
    9: MASTERY,
    10: MASTERY,
  },
  infiltrator: {
    1: { kind: "start" },
    2: card("01064"), // Surveillance Team
    3: card("27042"), // Homeland Intervention
    4: card("27043"), // Global Logistics
    5: LMD,
    6: card("27041"), // Spider-Woman
    7: card("27040"), // Monica Chang
    8: card("08012"), // Quake
    9: MASTERY,
    10: MASTERY,
  },
  tactician: {
    1: { kind: "start" },
    2: card("01056"), // Tac Team
    3: card("27044"), // Field Agent
    4: card("27054"), // Government Liason (pool spelling; p. 12 prints "Liaison")
    5: LMD,
    6: card("27047"), // Dum Dum Dugan
    7: card("27046"), // Agent 13
    8: card("08011"), // Agent Coulson
    9: MASTERY,
    10: MASTERY,
  },
};

/** The fixed grant of one cell of the shared document. */
export const clearanceRewardOf = (specialization: Specialization, rank: ClearanceRank): ClearanceReward =>
  COLUMN_REWARDS[specialization][rank];

/** One card of the set-aside Clearance deck (printed p. 11), with the Aspect group the page lists it under. */
export interface ClearanceSetAsideCard {
  readonly aspect: PoolAspect;
  readonly cardId: CardId;
}

const setAside = (aspect: PoolAspect, id: string): ClearanceSetAsideCard => ({ aspect, cardId: cardId(id) });

/**
 * The 24-card set-aside deck (printed p. 11), one copy of each, in the order the page lists them: Basics 7,
 * Leadership 5, Justice 8, Protection 3, Aggression 1. This is a separate named list from the Supply: a claimed
 * copy leaves this deck, never a pool bucket (the pool page's quantities already follow the set-aside).
 */
export const CLEARANCE_SET_ASIDE_CARDS: readonly ClearanceSetAsideCard[] = [
  // Basics (7)
  setAside("basic", "27046"), // Agent 13
  setAside("basic", "27047"), // Dum Dum Dugan
  setAside("basic", "27054"), // Government Liason
  setAside("basic", "01083"), // Mockingbird
  setAside("basic", "01084"), // Nick Fury
  setAside("basic", "27055"), // Sky Destroyer
  setAside("basic", "04020"), // War Machine
  // Leadership (5)
  setAside("leadership", "21011"), // Captain America
  setAside("leadership", "23016"), // Command Team
  setAside("leadership", "01069"), // Get Ready
  setAside("leadership", "01067"), // Maria Hill
  setAside("leadership", "01073"), // The Triskelion
  // Justice (8)
  setAside("justice", "08011"), // Agent Coulson
  setAside("justice", "27044"), // Field Agent
  setAside("justice", "27043"), // Global Logistics
  setAside("justice", "27042"), // Homeland Intervention
  setAside("justice", "27040"), // Monica Chang
  setAside("justice", "27041"), // Spider-Woman
  setAside("justice", "01064"), // Surveillance Team
  setAside("justice", "08012"), // Quake
  // Protection (3)
  setAside("protection", "01081"), // Armored Vest
  setAside("protection", "01080"), // Med Team
  setAside("protection", "01075"), // Black Widow
  // Aggression (1)
  setAside("aggression", "01056"), // Tac Team
];
