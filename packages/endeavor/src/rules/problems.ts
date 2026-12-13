/**
 * The Endeavor rules' refusals, typed the way the engine's `DeckProblem` is: a code a screen can branch on, and the
 * sentence it shows as it stands. A refusal is never a thrown error and never a partial write — the caller gets the codes
 * and leaves the run exactly as it read it (tickets 03/04).
 *
 * Ticket 03's shop strings predate this shape and stay as they are; the paths added with ticket 04 use these.
 */

/** One refusal: `code` is stable and machine-readable, `message` is English and shown verbatim. */
export interface EndeavorProblem<Code extends string = string> {
  readonly code: Code;
  readonly message: string;
}

/** Why a Helicarrier purchase was refused. */
export type BuyProblemCode =
  /** The space is not holding an offer (unrestocked, unresolved, empty, or already sold). */
  | "space_not_offered"
  /** The offer's own bucket has no copy left: another space drew and sold the last one. */
  | "pool_exhausted"
  /** The Agent cannot pay the space's price. */
  | "not_enough_xp"
  /** The offer's Aspect is not one this Agent has unlocked. */
  | "aspect_not_unlocked";

/** Why a run deck refused a line: the rules ticket 02 settled, as codes ticket 05 can read too. */
export type RunDeckProblemCode =
  /** The card is neither a signature card nor one of the Agent's owned Assets. */
  | "not_owned"
  /** Not Basic, not an unlocked Aspect, and not allowed by the hero's own deckbuilding rule. */
  | "aspect_locked"
  /** Fewer than 40 counted cards (identity and permanents excluded, RRG v1.8 p. 49). */
  | "deck_too_small"
  /** More than 50 counted cards. */
  | "deck_too_large"
  /** More than 3 copies of a printed title, grouped by title and never by id. */
  | "too_many_copies"
  /** The identity set is not present at its printed quantities. */
  | "identity_set_mismatch"
  /** The card pool does not hold the Agent's hero: a data bug, never a player's mistake. */
  | "identity_missing";

/** Why a deck move was refused: a line problem, or the Asset not being where the move expects it. */
export type DeckMoveProblemCode =
  | RunDeckProblemCode
  /** An equip named an Asset that is not in the Agent's General Assets. */
  | "not_in_general_assets"
  /** An unequip named an Asset that is not in the Agent's deck. */
  | "not_in_deck";

/** Why a sale was refused (ticket 10): a line problem, an Asset that is not there, or one with no bucket. */
export type SellProblemCode =
  | RunDeckProblemCode
  /** The named Asset is in neither the Agent's deck nor their General Assets. */
  | "asset_not_owned"
  /** The copy never came from the Supply, so no bucket can take it back (ADR 0003). */
  | "asset_not_sellable"
  /** The catalogue holds no Supply bucket for the card: a data bug, never a player's mistake. */
  | "asset_not_in_catalogue";

/** Why learning an Aspect was refused (ticket 11). */
export type LearnProblemCode =
  /** An Encounter is in progress: the Helicarrier's actions may not be taken while engaged (printed p. 10). */
  | "attempt_in_progress"
  /** Only Justice and Leadership can be learned. */
  | "aspect_not_learnable"
  /** This Agent already paid for that Aspect. */
  | "aspect_already_unlocked"
  /** The Agent cannot pay the 2,500 XP. */
  | "not_enough_xp";

/** Why an R&D bundle was refused (ticket 19). */
export type ResearchProblemCode =
  /** An Encounter is in progress: the Helicarrier's actions may not be taken while engaged (printed p. 10). */
  | "attempt_in_progress"
  /** A Settlement draft still exists: it must be resolved before the Helicarrier's actions resume. */
  | "settlement_pending"
  /** The Helicarrier owes a debrief (the shop reset): it must be performed before another purchase. */
  | "debrief_pending"
  /** The Aspect is not one this Agent has unlocked (basic, starting or learned only). */
  | "aspect_not_unlocked"
  /** The Agent cannot pay the 750 XP. */
  | "not_enough_xp";

/** Why a Clearance step was refused (ticket 20): the Helicarrier actions of printed pp. 11–12, in the order asked. */
export type ClearanceProblemCode =
  /** An Encounter is in progress (or its Settlement still pending): the Helicarrier's actions wait (printed p. 11). */
  | "attempt_in_progress"
  /** The other Agent currently follows this Specialization: the two Agents' Specializations always differ. */
  | "specialization_held_by_other_agent"
  /** Choosing the Specialization this Agent already follows changes nothing. */
  | "specialization_already_current"
  /** This (column, rank) is already claimed, this Agent already crossed rank 05 in this column, or this Agent
   * already holds Advanced Life Model Decoy access, so a further rank-05 crossing would be redundant. */
  | "rank_already_claimed"
  /** Ranks are claimed downward in order: this rank is ahead of the column's first rank this Agent may claim. */
  | "rank_not_next"
  /** The Agent cannot pay the rank's printed XP price. */
  | "not_enough_xp";

/** Why a trade or an Aspect swap was refused (ticket 24). */
export type TradeProblemCode =
  /** An Encounter is in progress: the Helicarrier's actions may not be taken while engaged (printed p. 10). */
  | "attempt_in_progress"
  /** The giver and the receiver are the same Agent. */
  | "same_agent"
  /** The Asset is in the giver's deck: it must be unequipped on the deck screen first, so no deck is stranded illegal. */
  | "asset_in_deck"
  /** The Asset is not in the giver's General Assets (it is unowned, or the other Agent's). */
  | "asset_not_in_general_assets"
  /** The XP amount is not a whole, positive number. */
  | "invalid_amount"
  /** The giver does not hold that much XP: a balance never goes negative. */
  | "not_enough_xp"
  /** The learned Aspects are the same on both sides (or neither side has any), so a swap would move nothing. */
  | "nothing_to_swap"
  /** A swap would leave an Agent's current deck illegal under the Aspect rules (the launch's own deck checks). */
  | "deck_illegal";

/** Why taking or (un)equipping a Mastery Card was refused (ticket 23): the shared deck, possession and Units. */
export type MasteryProblemCode =
  /** An Encounter is in progress, or its Settlement still pending: the loadout changes only between Encounters. */
  | "attempt_in_progress"
  /** The named card is not one of the Mastery deck (a Milano mod, or no Market card at all). */
  | "not_a_mastery_card"
  /** This Agent already possesses the one shared copy. */
  | "already_possessed"
  /** The other Agent possesses the one shared copy: taking removed it from the deck for both Agents. */
  | "possessed_by_other_agent"
  /** This Agent does not possess the card, so it cannot equip it. */
  | "not_possessed"
  /** The card is already in this Agent's loadout. */
  | "already_equipped"
  /** The card is not in this Agent's loadout, so there is nothing to unequip. */
  | "not_equipped"
  /** Equipping it would take the loadout's total Unit Cost over this Agent's Mastery Units. */
  | "mastery_capacity_exceeded";

/** Why launching an Encounter was refused. */
export type LaunchProblemCode =
  /** The Reality × DZ pair is not on the rewards chart. */
  | "unknown_drop_zone"
  /** The row exists but this build does not implement it (only Realities 01 and 02 are implemented). */
  | "drop_zone_not_implemented"
  /** The Reality is implemented but this run has not opened it (both Agents must recruit a hero there first). */
  | "reality_locked"
  /** The scenario is not one of the DZ's printed encounters. */
  | "unknown_encounter"
  /** A modular set was named twice, a reward set is not one of the sets in play, a repeat brought none, or a set the
   * encounter does not print. */
  | "modular_mismatch"
  /** A repeat play named more than two sets to bring (the rulebook's "up to 2 sets max"). */
  | "too_many_modular_sets"
  /** More than two sets were named as reward sets (the rulebook's "up to 2 sets max"). */
  | "too_many_reward_sets"
  /** No hero was named for an Agent, or that Agent has none recruited in the Drop Zone's Reality. */
  | "hero_not_seated"
  /** The named hero is not one this Agent recruited in the Drop Zone's Reality (Hero Lock). */
  | "hero_locked"
  /** A settlement draft exists: the run must settle its Aftermath before another Encounter can launch. */
  | "settlement_pending"
  /** The Helicarrier owes a debrief (the shop reset): it must be performed before another Encounter can launch. */
  | "debrief_pending"
  /** A seat's deck is illegal to the engine even with its off-Aspect copies granted. */
  | "deck_illegal";

/** Why an H.E.R.O. step was refused (ticket 08). */
export type InfluenceProblemCode =
  /** The completed cell still has an unchecked box, so no recruit is allowed yet. */
  | "influence_slot_not_marked"
  /** The Agent has no award on this draft, or an option the award does not offer. */
  | "influence_choice_not_offered"
  /** The target tier's influence deck is empty and no hero of that tier can be rebuilt into it. */
  | "influence_deck_empty"
  /** The named hero is not in the shared Candidate Pool. */
  | "candidate_not_available"
  /** The candidate's tier is not the completed cell's target tier. */
  | "candidate_tier_mismatch"
  /** The target cell already holds a recruit (or a Tier-S cell has no next cell). */
  | "recruit_cell_occupied"
  /** Either Agent's document already has the hero, locked to a Reality. */
  | "hero_already_recruited"
  /** An influence choice is still unanswered on the draft. */
  | "influence_pending";

/** Why a settlement step was refused. */
export type SettlementProblemCode =
  | InfluenceProblemCode
  /** The run has no launched Encounter to settle. */
  | "no_active_attempt"
  /** The run is waiting on a different Encounter than the one the game names. */
  | "attempt_mismatch"
  /** The run holds a Settlement draft for a different Encounter. */
  | "draft_mismatch"
  /** No drop numbered `n` exists in the draft. */
  | "unknown_drop"
  /** A drop was addressed before the earlier unresolved one had been resolved. */
  | "out_of_order"
  /** The drop already resolved (or was never a card) and is not waiting for an Aspect. */
  | "drop_not_waiting_for_aspect"
  /** The drop is not waiting for a card (its Aspect is still unknown, or it is resolved). */
  | "drop_not_waiting_for_card"
  /** The named Aspect is not one of the pool's five. */
  | "invalid_aspect"
  /** The card is not in the drop's open bucket, or its copies are already spent by this draft. */
  | "card_not_available"
  /** At least one drop is still unresolved. */
  | "drops_unresolved"
  /** The game's own facts are impossible: a negative side-scheme count, or a credited card the pool does not hold as a
   * minion. A content bug, said loudly rather than paid as nothing. */
  | "invalid_game_facts"
  /** The draft is not a loss, or it carries no offer for this Agent. */
  | "tech_not_offered"
  /** The Tech decision names a card the Agent may not have, or a move its held card does not allow. */
  | "tech_choice_invalid"
  /** A Reality completion's On Leave-or-Drop choice is still unanswered on the draft (ticket 22). */
  | "leave_pending"
  /** The Agent has no On Leave choice on this draft, it is already answered, or the named hero is not one of the
   * Agent's own recruited heroes (a starting hero never is). */
  | "leave_choice_not_offered"
  /** A settlement draft still exists: it must be resolved before an undo. */
  | "draft_pending"
  /** The run's history holds no settlement to undo. */
  | "nothing_to_undo"
  /** A decision was made after the settlement: only the latest one, untouched since, can be undone. */
  | "settlement_not_latest"
  /** The run owes no debrief. */
  | "debrief_not_pending"
  /** A won Encounter's debrief must restock the shop; it cannot be skipped. */
  | "debrief_restock_required";
