/**
 * The run's event log: what was *decided*, beside the roll log's what was *drawn*.
 *
 * `withRoll` and `withEvent` are the same one-line append, kept separate because the two logs say different things: a roll
 * replays from the seed, an event is a choice the seed cannot reproduce. The provenance screen (ticket 07) reads both.
 */
import type { RunEvent } from "../run/types.js";

/** Appends one entry; its sequence number is the log's own length plus one, exactly as `withRoll` numbers a roll. */
export function withEvent(history: readonly RunEvent[], entry: Omit<RunEvent, "n">): readonly RunEvent[] {
  return [...history, { n: history.length + 1, ...entry }];
}
