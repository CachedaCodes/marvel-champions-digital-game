/**
 * The client's one doorway to Endeavor runs: the storage under it and the package's Suit-Up rules over it. Every
 * screen and the lifecycle test go through here, so there is a single place where a run is created, read and deleted,
 * and a single place that owns the clock and the seed (never the package: it is a pure function of what it is handed).
 *
 * Like `campaignService()` (`session.ts`), the app's service is built on first use and kept for the session: a player
 * who never opens Endeavor never opens its database. A test swaps its own service in with `setEndeavorServiceForTests`.
 */
import {
  ENDEAVOR_MODE_VERSION,
  ENDEAVOR_RECORD_SCHEMA,
  MemoryEndeavorStorage,
  runForNode,
  suitUp,
  type EndeavorPutOutcome,
  type EndeavorRun,
  type EndeavorStorage,
  type EndeavorSummary,
  type SuitUpChoice,
} from "@mc/endeavor";
import { IdbEndeavorStorage } from "./idb-endeavor-storage.js";

/** What creating a run came to: the run as stored, or the reasons it was refused (as the package words them). */
export type EndeavorCreateResult =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly string[] };

export interface EndeavorServiceOptions {
  readonly storage: EndeavorStorage;
  /** Epoch milliseconds. Injected so tests are deterministic; the package itself never reads a clock. */
  readonly now?: () => number;
  /** A fresh seed for a new run: every mode roll comes from it. */
  readonly seed?: () => number;
}

/** A seed for a run's rolls: a 32-bit unsigned integer, from the platform's CSPRNG where there is one. */
function randomSeed(): number {
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    return globalThis.crypto.getRandomValues(new Uint32Array(1))[0]!;
  }
  return Math.floor(Math.random() * 0x1_0000_0000);
}

/**
 * Whether `run` was written by this build. Runs are disposable in this fork: a record from another schema or another
 * version of the mode's data is deleted, never migrated (owner decision, 2026-12-08), because a field that changed
 * meaning would make a half-readable run worse than no run at all. Any other version counts, a newer one included: a
 * build cannot know what a field it has never seen means.
 */
function isCurrentRun(run: EndeavorRun): boolean {
  return run.schemaVersion === ENDEAVOR_RECORD_SCHEMA && run.modeVersion === ENDEAVOR_MODE_VERSION;
}

export class EndeavorService {
  readonly #storage: EndeavorStorage;
  readonly #now: () => number;
  readonly #seed: () => number;

  constructor(options: EndeavorServiceOptions) {
    this.#storage = options.storage;
    this.#now = options.now ?? (() => Date.now());
    this.#seed = options.seed ?? randomSeed;
  }

  /** The storage under the service, for a screen that needs the raw contract (the campaign service exposes the same). */
  get storage(): EndeavorStorage {
    return this.#storage;
  }

  /** Every run this build can open, most recently created first. */
  async listRuns(): Promise<readonly EndeavorSummary[]> {
    const summaries = await this.#storage.list();
    const current: EndeavorSummary[] = [];
    for (const summary of summaries) {
      // A summary carries no version, so the row itself is read to tell this build's run from an older one's. A shelf
      // holds a handful of runs, which is cheaper than a second version column every storage would have to keep in step.
      const run = await this.#storage.load(summary.id);
      if (run === null) continue;
      if (!isCurrentRun(run)) {
        await this.#discard(summary.id);
        continue;
      }
      current.push(summary);
    }
    return current;
  }

  /**
   * Creates and stores a run for two Agents' Suit-Up choices. The seed and the timestamp are taken here, in the client;
   * an illegal choice set is refused by the package with its reasons, and an id already stored is refused too.
   */
  async createRun(choices: readonly [SuitUpChoice, SuitUpChoice]): Promise<EndeavorCreateResult> {
    const result = suitUp({
      agents: choices,
      seed: this.#seed(),
      now: new Date(this.#now()).toISOString(),
    });
    if (!result.ok) return { ok: false, problems: result.problems };
    const created = await this.#storage.create(result.run);
    if (!created.ok) return { ok: false, problems: [`a run with the id ${result.run.id} is already stored`] };
    return { ok: true, run: created.run };
  }

  /**
   * Writes `run` back over the revision and token it was read at. The storage compares both in one transaction, so a
   * screen holding an older read is refused (`ok: false, reason: "conflict"`) instead of overwriting the newer record:
   * there is one run, not two, so a conflict is reloaded and shown, never resolved by picking a writer.
   */
  saveRun(run: EndeavorRun): Promise<EndeavorPutOutcome> {
    return this.#storage.putIfRevision(run, { revision: run.revision, writeId: run.writeId });
  }

  /**
   * ISO 8601 now, from the clock the service owns. A run event carries when it happened, and the package never reads a
   * clock: screens ask for this and hand it to `buyOffer`, `equipAsset` or `unequipAsset`.
   */
  timestamp(): string {
    return new Date(this.#now()).toISOString();
  }

  /** The run, or null when it is gone — or was written by another schema or mode version, which is deleted, not migrated. */
  async loadRun(id: string): Promise<EndeavorRun | null> {
    const run = await this.#storage.load(id);
    if (run === null || isCurrentRun(run)) return run;
    await this.#discard(id);
    return null;
  }

  /**
   * The run waiting on the Encounter a finished game names (`CampaignGameInput.nodeId`, `<run id>/R-01/DZ-2/1`), or null
   * when no run has that attempt in progress. This is how Game over finds its way back without trusting the game state;
   * ticket 06 settles the run it finds and clears the attempt.
   */
  async runForNode(nodeId: string): Promise<EndeavorRun | null> {
    const current: EndeavorRun[] = [];
    for (const summary of await this.#storage.list()) {
      const run = await this.#storage.load(summary.id);
      if (run === null) continue;
      if (!isCurrentRun(run)) {
        await this.#discard(summary.id);
        continue;
      }
      current.push(run);
    }
    return runForNode(current, nodeId);
  }

  /** Deletes a run this build cannot read. A delete that fails leaves the row for its next read to try again. */
  async #discard(id: string): Promise<void> {
    try {
      await this.#storage.remove(id);
    } catch {
      // The run is unusable either way: a stale row that survives is deleted when it is read again.
    }
  }

  /** Deletes a run; `true` when there was one. */
  deleteRun(id: string): Promise<boolean> {
    return this.#storage.remove(id);
  }
}

let service: EndeavorService | null = null;

/** The app's service, built on first use over IndexedDB (the in-memory store where there is none, as in a test). */
export function endeavorService(): EndeavorService {
  service ??= new EndeavorService({
    storage: typeof indexedDB !== "undefined" ? new IdbEndeavorStorage() : new MemoryEndeavorStorage(),
  });
  return service;
}

/** Tests only: use `next` as the app's service, or null to forget the shared one. */
export function setEndeavorServiceForTests(next: EndeavorService | null): void {
  service = next;
}
