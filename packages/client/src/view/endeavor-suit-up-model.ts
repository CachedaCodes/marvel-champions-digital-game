/**
 * Suit-Up's rule as the screen states it: whether two Agents' choices can create a run, and why not.
 *
 * `@mc/endeavor`'s `suitUp` is the authority and refuses an illegal set itself; this model only lets the page draw
 * the answer before the button is pressed (the create action stays unavailable until the choices are valid), so the
 * two can never disagree about what is missing. The words are English, from the app's catalog.
 */
import type { CardId } from "@mc/content";
import type { StartingAspect } from "@mc/endeavor";
import { t } from "../i18n/translate.js";

/** One Agent's choices at Suit-Up: a hero has been picked, an Aspect has been picked, or neither yet. */
export interface EndeavorPick {
  readonly hero: CardId | null;
  readonly aspect: StartingAspect | null;
}

/** The two Agents' choices, in seat order (A1, A2). */
export type EndeavorPicks = readonly [EndeavorPick, EndeavorPick];

/** Why these choices cannot create a run, or null when they can. */
export function suitUpProblemOf(picks: EndeavorPicks): string | null {
  if (picks.some((pick) => pick.hero === null || pick.aspect === null)) return t("endeavor.suitUp.needBoth");
  const [first, second] = picks;
  if (String(first.hero) === String(second.hero)) return t("endeavor.suitUp.sameHero");
  if (first.aspect === second.aspect) return t("endeavor.suitUp.sameAspect");
  return null;
}

/** The create action: available only once both Agents' choices are valid, with the reason it is not. */
export function suitUpCreateOf(picks: EndeavorPicks): { readonly enabled: boolean; readonly reason: string | null } {
  const problem = suitUpProblemOf(picks);
  return { enabled: problem === null, reason: problem };
}

/** The Aspect's name as a person reads it ("Aggression", "Protection"). */
export function startingAspectLabelOf(aspect: StartingAspect): string {
  return t(`aspect.${aspect}`);
}

/** An Agent's own title: "Agent 1", "Agent 2". */
export function agentTitleOf(seat: 1 | 2): string {
  return t("endeavor.suitUp.agent", { number: seat });
}
