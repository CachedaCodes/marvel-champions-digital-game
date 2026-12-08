/**
 * `EndeavorStorage` on IndexedDB, in the mode's own database (`mc-endeavor`) — one object store, keyed by
 * `EndeavorRun.id`. A run is small and written whole, like a `CampaignRecord` and for the same reasons
 * (`engine/idb-campaign-storage.ts`): there is no append log to split across stores, and a write to a run can never
 * break a game resume because no other feature opens this database.
 *
 * Every write advances the record's `revision` and stamps a fresh `writeId` in the same transaction that read the
 * stored row, so `putIfRevision` compares both against the row it is replacing and two writers cannot both move on
 * from one revision. `create` refuses an id that is already stored — a run is never replaced by starting another.
 */
import { randomToken, sameToken, summaryOf } from "@mc/endeavor";
import type {
  EndeavorCreateOutcome,
  EndeavorPutOutcome,
  EndeavorRun,
  EndeavorStorage,
  EndeavorSummary,
  EndeavorToken,
} from "@mc/endeavor";

const DB_NAME = "mc-endeavor";
const DB_VERSION = 1;
const STORE = "runs";

/** The database and store this storage opens, for the saved-databases list and its test. */
export const ENDEAVOR_DATABASE = DB_NAME;
export const ENDEAVOR_STORE = STORE;

function settle<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

function committed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB transaction failed"));
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted"));
  });
}

/** `run` as a new write over `previous` (or a new row for null): the revision moves on and a fresh token is set. */
function stamped(run: EndeavorRun, previous: EndeavorRun | null): EndeavorRun {
  return { ...run, revision: (previous?.revision ?? 0) + 1, writeId: randomToken() };
}

export class IdbEndeavorStorage implements EndeavorStorage {
  readonly #factory: IDBFactory;
  #db: Promise<IDBDatabase> | null = null;

  /** `factory` is injectable so a test can hand in a fresh fake database per case, as the other storages do. */
  constructor(factory: IDBFactory = indexedDB) {
    this.#factory = factory;
  }

  async create(run: EndeavorRun): Promise<EndeavorCreateOutcome> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    // The existence check and the write share one readwrite transaction: IndexedDB runs overlapping readwrite
    // transactions one after the other, so two creates of one id can never both pass.
    const existing = await settle(store.get(run.id) as IDBRequest<EndeavorRun | undefined>);
    if (existing) {
      await done;
      return { ok: false, reason: "exists" };
    }
    const written = stamped(run, null);
    store.put(written);
    await done;
    return { ok: true, run: written };
  }

  async put(run: EndeavorRun): Promise<EndeavorRun> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    // Read the revision and write the next one inside the same transaction: two writers can never both advance from one value.
    const current = await settle(store.get(run.id) as IDBRequest<EndeavorRun | undefined>);
    const written = stamped(run, current ?? null);
    store.put(written);
    await done;
    return written;
  }

  async putIfRevision(run: EndeavorRun, expected: EndeavorToken): Promise<EndeavorPutOutcome> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    // The comparison and the write are one `readwrite` transaction: a writer that commits between a caller's earlier
    // read and this write makes the token differ, and nothing is written.
    const current = await settle(store.get(run.id) as IDBRequest<EndeavorRun | undefined>);
    if (!sameToken(current ?? null, expected)) {
      await done;
      return { ok: false, reason: "conflict" };
    }
    const written = stamped(run, current ?? null);
    store.put(written);
    await done;
    return { ok: true, run: written };
  }

  async load(id: string): Promise<EndeavorRun | null> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readonly");
    const done = committed(transaction);
    const found = await settle(transaction.objectStore(STORE).get(id) as IDBRequest<EndeavorRun | undefined>);
    await done;
    return found ?? null;
  }

  async list(): Promise<readonly EndeavorSummary[]> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readonly");
    const done = committed(transaction);
    const all = await settle(transaction.objectStore(STORE).getAll() as IDBRequest<EndeavorRun[]>);
    await done;
    // Most recently created first, with the id breaking a tie at one timestamp (the same order the memory store keeps).
    return all
      .sort((a, b) => (a.createdAt === b.createdAt ? b.id.localeCompare(a.id) : b.createdAt.localeCompare(a.createdAt)))
      .map(summaryOf);
  }

  async remove(id: string): Promise<boolean> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    const found = await settle(store.get(id) as IDBRequest<EndeavorRun | undefined>);
    if (!found) {
      await done;
      return false;
    }
    store.delete(id);
    await done;
    return true;
  }

  #open(): Promise<IDBDatabase> {
    this.#db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = this.#factory.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("could not open the Endeavor database"));
    });
    return this.#db;
  }
}
