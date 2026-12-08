import "fake-indexeddb/auto";
import { describe, expect, test } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { suitUp, tierCHeroesOf, type EndeavorRun } from "@mc/endeavor";
import { IdbEndeavorStorage } from "./idb-endeavor-storage.js";

const ROSTER = tierCHeroesOf();

/** A fixed run: two Tier-C heroes, one of each starting Aspect, at one seed and timestamp. */
function aRun(id = "run-1"): EndeavorRun {
  const result = suitUp({
    agents: [
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "protection" },
    ],
    seed: 7,
    now: "2026-12-08T10:00:00.000Z",
    id,
    writeId: "write-1",
  });
  if (!result.ok) throw new Error("the fixture run did not build");
  return result.run;
}

describe("IdbEndeavorStorage", () => {
  test("creates a run at revision 1 and refuses a second run with its id", async () => {
    const storage = new IdbEndeavorStorage(new IDBFactory());
    const created = await storage.create(aRun());
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.run.revision).toBe(1);
    expect(created.run.writeId).not.toBe("write-1");

    expect(await storage.create(aRun())).toEqual({ ok: false, reason: "exists" });
    expect(await storage.load("run-1")).toEqual(created.run);
  });

  test("advances the revision on a whole-record write and answers the row as stored", async () => {
    const storage = new IdbEndeavorStorage(new IDBFactory());
    const created = await storage.create(aRun());
    if (!created.ok) throw new Error("the fixture run did not store");
    const written = await storage.put({ ...created.run, seed: 9 });
    expect(written.revision).toBe(created.run.revision + 1);
    expect(written.seed).toBe(9);
    expect(written.writeId).not.toBe(created.run.writeId);
    expect(await storage.load("run-1")).toEqual(written);
  });

  test("a conditional write compares revision and write id, and changes nothing when they differ", async () => {
    const storage = new IdbEndeavorStorage(new IDBFactory());
    const created = await storage.create(aRun());
    if (!created.ok) throw new Error("the fixture run did not store");
    // A successful conditional write over the token just read.
    const written = await storage.putIfRevision({ ...created.run, seed: 11 }, created.run);
    if (!written.ok) throw new Error("the conditional write should have matched");
    expect(written.run.revision).toBe(created.run.revision + 1);
    expect(written.run.seed).toBe(11);
    // The old token is stale now: the newer record is left exactly as it was.
    expect(await storage.putIfRevision({ ...created.run, seed: 12 }, created.run)).toEqual({
      ok: false,
      reason: "conflict",
    });
    expect(await storage.load("run-1")).toEqual(written.run);
  });

  test("lists the most recently created run first and removes a run once", async () => {
    const storage = new IdbEndeavorStorage(new IDBFactory());
    const older = aRun("older");
    const newer = { ...aRun("newer"), createdAt: "2026-12-09T10:00:00.000Z" };
    await storage.create(older);
    await storage.create(newer);
    expect((await storage.list()).map((run) => run.id)).toEqual(["newer", "older"]);

    expect(await storage.remove("older")).toBe(true);
    expect(await storage.remove("older")).toBe(false);
    expect(await storage.load("older")).toBeNull();
  });
});
