/**
 * The client's one doorway to Endeavor runs: the storage under it and the package's Suit-Up rules over it. Every
 * screen and the lifecycle test go through here, so there is a single place where a run is created, read and deleted,
 * and a single place that owns the clock and the seed (never the package: it is a pure function of what it is handed).
 *
 * Like `campaignService()` (`session.ts`), the app's service is built on first use and kept for the session: a player
 * who never opens Endeavor never opens its database. A test swaps its own service in with `setEndeavorServiceForTests`.
 */
import {
  MemoryEndeavorStorage,
  suitUp,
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

  /** Every run, most recently created first. */
  listRuns(): Promise<readonly EndeavorSummary[]> {
    return this.#storage.list();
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

  loadRun(id: string): Promise<EndeavorRun | null> {
    return this.#storage.load(id);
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
