import type { RunEvent } from "@mc/endeavor";
import type { HintGlyph } from "@mc/ui";

/** The ink bar across the top, the same shape every Endeavor screen's has. */
export interface EndeavorLogTopBarModel {
  readonly backLabel: string;
  readonly backName: string;
  readonly title: string;
  /** The day the run was created. */
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/** One line of the event log: what happened, when, to whom, and the package's own one-line result. */
export interface EndeavorLogEventModel {
  /** "ev-12": the event's number, stable as the page re-renders. */
  readonly key: string;
  /** "#12": its place in the log. */
  readonly number: string;
  /** The recorded ISO timestamp, for the row's `<time datetime>`; null when the stored text is not a date. */
  readonly at: string | null;
  /** "10 Dec, 2:32 PM": when it was recorded, in the card language's own form. */
  readonly time: string;
  /** The machine kind, for the row's own attribute. */
  readonly kind: RunEvent["kind"];
  /** "Settlement", "Sale"…: the kind in words. */
  readonly kindLabel: string;
  /** "Agent 1", "Agent 2" or "Shared". */
  readonly agent: string;
  /** The one line the record already stores. */
  readonly result: string;
  /** A settlement or an undo: drawn with the caution edge so it stands out at a glance. */
  readonly prominent: boolean;
}

/** One die the run drew: its place, what it was for, the number, and what it decided. */
export interface EndeavorLogRollModel {
  /** "roll-3". */
  readonly key: string;
  /** "#3": its place in the draw order. */
  readonly number: string;
  /** "Aspect Roll · Tier B": the machine purpose in words. */
  readonly purpose: string;
  /** The number the draw produced. */
  readonly value: string;
  /** What the roll decided, in the record's own words. */
  readonly result: string;
}

/** Everything the run log shows: both sections, and the way out when there is no run to show. */
export interface EndeavorLogPageModel {
  readonly phone: boolean;
  readonly topBar: EndeavorLogTopBarModel;
  readonly runName: string;
  readonly eventsHeading: string;
  readonly events: readonly EndeavorLogEventModel[];
  /** Said in the section's place when the run has recorded nothing, or null when it has. */
  readonly eventsEmpty: string | null;
  readonly rollsHeading: string;
  readonly rolls: readonly EndeavorLogRollModel[];
  /** Said in the section's place when the run has drawn nothing, or null when it has. */
  readonly rollsEmpty: string | null;
  readonly failed: { readonly message: string; readonly backLabel: string } | null;
  readonly loading: boolean;
  readonly reading: string;
}

/** What the page says as one typed event. The log only ever goes back: it never writes. */
export type EndeavorLogEvent = { readonly type: "back" };

export const ENDEAVOR_LOG_EVENT = "mc-endeavor-log";
