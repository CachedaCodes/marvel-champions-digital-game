/**
 * The debrief: the Helicarrier's shop reset between Encounters, just before the next mission.
 *
 * The rulebook (v2.2, Helicarrier pages) says that after a mission the assets reset if it was a success, and that after
 * a failure the player chooses whether to reset the shop. The mode records the obligation on the run (`debrief`) when a
 * settlement commits, refuses to launch while it stands, and clears it when the Agents perform it.
 *
 * It is not a decision the campaign's history keeps: it is a shop reset, and the shop state itself is the record, so
 * performing it appends no event and reads no clock. A win's reset is obligatory (`restock: false` is refused); a loss's
 * may be skipped.
 */
import type { EndeavorRun } from "../run/types.js";
import type { EndeavorProblem, SettlementProblemCode } from "./problems.js";
import { restockShop } from "./shop.js";

export interface DebriefView {
  readonly outcome: "win" | "loss";
  /** A win owes the reset; a loss leaves it to the Agents. */
  readonly maySkip: boolean;
}

export type DebriefOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<SettlementProblemCode>[] };

const refuse = (code: SettlementProblemCode, message: string) => ({
  ok: false as const,
  problems: [{ code, message }],
});

/** What the run owes before its next Encounter, or null when nothing is owed. */
export function debriefOf(run: EndeavorRun): DebriefView | null {
  const debrief = run.debrief;
  if (!debrief) return null;
  return { outcome: debrief.outcome, maySkip: debrief.outcome === "loss" };
}

/**
 * Performs the debrief: `restock` true resets the shop (drawing through the run's stream, so the caller saves the run),
 * false keeps it. A win cannot skip; a loss may. Either way the obligation is cleared, so the run can launch again.
 */
export function performDebrief(run: EndeavorRun, restock: boolean): DebriefOutcome {
  const debrief = run.debrief;
  if (!debrief) return refuse("debrief_not_pending", "The run owes no debrief.");
  if (debrief.outcome === "win" && !restock) {
    return refuse("debrief_restock_required", "After a won Encounter the Helicarrier's shop must be restocked.");
  }
  const reset = restock ? restockShop(run) : run;
  return { ok: true, run: { ...reset, debrief: null } };
}
