/**
 * What a run store must do, and what a caller may assume about it.
 *
 * A run is written whole: a Suit-Up, a purchase or a settlement is one atomic step, so there is no append log here.
 * Every write moves the record one revision on and stamps a fresh write token; `putIfRevision` compares both, so two
 * devices writing from the same read cannot silently overwrite each other (`CampaignStorage`'s convention).
 */
import type { EndeavorRun } from "./types.js";

/** A run, as a list shows it: enough to name and date it without loading the whole record. */
export interface EndeavorSummary {
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
}

/** The token a conditional write compares: revision and write id together, so two writes at one revision differ. */
export interface EndeavorToken {
  readonly revision: number;
  readonly writeId: string;
}

export type EndeavorCreateOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly reason: "exists" };

export type EndeavorPutOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  /** The stored run is at another token (or gone): nothing was written. */
  | { readonly ok: false; readonly reason: "conflict" };

export interface EndeavorStorage {
  /** Records a new run (revision 1, a fresh write token). Refuses an id that already exists. */
  create(run: EndeavorRun): Promise<EndeavorCreateOutcome>;
  /** Whole-record write: the stored revision plus one, a fresh token. Creates the row when it is absent. */
  put(run: EndeavorRun): Promise<EndeavorRun>;
  /** The conditional write: in one step, compare the stored token, then write revision + 1 with a fresh token. */
  putIfRevision(run: EndeavorRun, expected: EndeavorToken): Promise<EndeavorPutOutcome>;
  load(id: string): Promise<EndeavorRun | null>;
  /** Every run, most recently created first. */
  list(): Promise<readonly EndeavorSummary[]>;
  /** Deletes a run; `true` when there was one. */
  remove(id: string): Promise<boolean>;
}

export const summaryOf = (run: EndeavorRun): EndeavorSummary => ({
  id: run.id,
  name: run.name,
  createdAt: run.createdAt,
});

export const sameToken = (stored: EndeavorRun | null, expected: EndeavorToken): boolean =>
  stored !== null && stored.revision === expected.revision && stored.writeId === expected.writeId;
