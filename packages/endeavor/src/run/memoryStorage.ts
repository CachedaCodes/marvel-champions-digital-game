/**
 * The in-memory store: the contract in `storage.ts` with no I/O, for tests and for a first look at a run's lifecycle.
 *
 * It behaves like the IndexedDB store the client ships: one synchronous step per write, a revision that always moves
 * on, and a conditional write that either compares equal and writes or changes nothing.
 */
import { randomToken } from "./tokens.js";
import {
  sameToken,
  summaryOf,
  type EndeavorCreateOutcome,
  type EndeavorPutOutcome,
  type EndeavorStorage,
  type EndeavorSummary,
  type EndeavorToken,
} from "./storage.js";
import type { EndeavorRun } from "./types.js";

export class MemoryEndeavorStorage implements EndeavorStorage {
  readonly #runs = new Map<string, EndeavorRun>();

  async create(run: EndeavorRun): Promise<EndeavorCreateOutcome> {
    if (this.#runs.has(run.id)) return { ok: false, reason: "exists" };
    const created: EndeavorRun = { ...run, revision: 1, writeId: randomToken() };
    this.#runs.set(created.id, created);
    return { ok: true, run: created };
  }

  async put(run: EndeavorRun): Promise<EndeavorRun> {
    const stored = this.#runs.get(run.id);
    const written: EndeavorRun = {
      ...run,
      revision: (stored?.revision ?? 0) + 1,
      writeId: randomToken(),
    };
    this.#runs.set(written.id, written);
    return written;
  }

  async putIfRevision(run: EndeavorRun, expected: EndeavorToken): Promise<EndeavorPutOutcome> {
    const stored = this.#runs.get(run.id) ?? null;
    if (!sameToken(stored, expected)) return { ok: false, reason: "conflict" };
    return { ok: true, run: await this.put(run) };
  }

  async load(id: string): Promise<EndeavorRun | null> {
    return this.#runs.get(id) ?? null;
  }

  async list(): Promise<readonly EndeavorSummary[]> {
    return [...this.#runs.values()]
      .sort((a, b) => (a.createdAt === b.createdAt ? b.id.localeCompare(a.id) : b.createdAt.localeCompare(a.createdAt)))
      .map(summaryOf);
  }

  async remove(id: string): Promise<boolean> {
    return this.#runs.delete(id);
  }
}
