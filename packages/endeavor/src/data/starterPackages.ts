/**
 * The two fixed aspect starter packages Endeavor deals each Agent at Suit-Up (app_rough_reqs.md, "Starter Decks"):
 * fifteen aspect cards and ten basic cards from a 2022-era card pool, one copy of each, twenty-five in total. The
 * other fifteen cards of the Agent's forty are the hero's own signature cards.
 *
 * These are the mode's own lists, not a game precon: they are the reason a Suit-Up deck is legal for any hero, since
 * every card in them is either Basic or from the package's Aspect.
 */
import { cardId, type CardId } from "@mc/content";

export type StartingAspect = "aggression" | "protection";

export const STARTING_ASPECTS: readonly StartingAspect[] = ["aggression", "protection"];

const aggression = [
  "06018", // Battle Fury
  "10011", // Brawn
  "14029", // Brute Force
  "01052", // Chase Them Down
  "18012", // Clobber
  "13013", // Into the Fray
  "13017", // Lie in Wait
  "05030", // Melee
  "04044", // Piercing Strike
  "04043", // Press the Advantage
  "01053", // Relentless Assault
  "09037", // Skilled Strike
  "13014", // Surprise Attack
  "01051", // Tigra
  "01054", // Uppercut
  "13034", // Athletic Conditioning
  "14032", // Beat 'Em Up
  "27054", // Government Liaison
  "01085", // Emergency
  "01087", // Haymaker
  "01092", // Helicarrier
  "06021", // Invulnerability
  "10032", // Resourceful
  "10019", // To the Rescue!
  "09021", // Warning
];

const protection = [
  "15030", // Bait and Switch
  "09012", // Brother Voodoo
  "01077", // Counter-Punch
  "08032", // Defensive Stance
  "03033", // Expert Defense
  "01078", // Get Behind Me
  "16017", // Hard to Ignore
  "01082", // Indomitable
  "27014", // Jump Flip
  "01076", // Luke Cage
  "09016", // Momentum Shift
  "06033", // Second Wind
  "14015", // Side Step
  "05015", // Tackle
  "27016", // What Doesn't Kill Me
  "13034", // Athletic Conditioning
  "14032", // Beat 'Em Up
  "27054", // Government Liaison
  "01085", // Emergency
  "01086", // First Aid
  "01092", // Helicarrier
  "06021", // Invulnerability
  "10032", // Resourceful
  "10019", // To the Rescue!
  "09021", // Warning
];

const CARD_IDS: Readonly<Record<StartingAspect, readonly CardId[]>> = {
  aggression: aggression.map(cardId),
  protection: protection.map(cardId),
};

/** The package's twenty-five card ids, one copy of each, in printed order. */
export function starterPackageOf(aspect: StartingAspect): readonly CardId[] {
  return CARD_IDS[aspect];
}
