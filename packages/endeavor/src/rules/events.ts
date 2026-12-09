/**
 * The run's event log: what was *decided*, beside the roll log's what was *drawn*.
 *
 * `withRoll` and `withEvent` are the same one-line append, kept separate because the two logs say different things: a roll
 * replays from the seed, an event is a choice the seed cannot reproduce. The provenance screen reads both.
 */
import type { RunEvent, SettlementDetail } from "../run/types.js";
import type { EndeavorRun } from "../run/types.js";

/** Appends one entry; its sequence number is the log's own length plus one, exactly as `withRoll` numbers a roll. */
export function withEvent(history: readonly RunEvent[], entry: Omit<RunEvent, "n">): readonly RunEvent[] {
  return [...history, { n: history.length + 1, ...entry }];
}

/** Appends the event that reverses a settlement (`undoLatestSettlement`). */
export function withUndoEvent(history: readonly RunEvent[], at: string, settlement: number): readonly RunEvent[] {
  return withEvent(history, {
    at,
    kind: "undo",
    agent: "shared",
    result: `Undid settlement ${settlement}.`,
    detail: { settlement },
  });
}

const isSettle = (
  event: RunEvent,
): event is RunEvent & { readonly kind: "settle"; readonly detail: SettlementDetail } => event.kind === "settle";

/** The `n` of every settlement an undo event names. */
function undoneSettlementNumbers(history: readonly RunEvent[]): ReadonlySet<number> {
  const undone = new Set<number>();
  for (const event of history) {
    if (event.kind === "undo" && "settlement" in event.detail) undone.add(event.detail.settlement);
  }
  return undone;
}

/**
 * The settled Encounters the rest of the mode reads: every `settle` event no `undo` names. A victory is one of these
 * whose detail's `outcome` is `"win"`; 08's slots, tiers and candidates all come from here, so an undone settlement can
 * never count twice.
 */
export function settledEvents(run: EndeavorRun): readonly (RunEvent & { readonly detail: SettlementDetail })[] {
  const undone = undoneSettlementNumbers(run.history);
  return run.history.filter(isSettle).filter((event) => !undone.has(event.n));
}

/** The last settlement that still stands, or null: what the hub offers to undo. */
export function latestSettlement(
  run: EndeavorRun,
): { readonly event: RunEvent & { readonly detail: SettlementDetail }; readonly latest: boolean } | null {
  const settled = settledEvents(run);
  const last = settled.at(-1);
  if (!last) return null;
  return { event: last, latest: run.history.at(-1)?.n === last.n };
}
