import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import { suitUp } from "../run/suitUp.js";
import { MemoryEndeavorStorage } from "./memoryStorage.js";
import type { EndeavorRun } from "../run/types.js";

const NOW = "2026-12-08T10:00:00.000Z";

const aRun = (id: string, now = NOW): EndeavorRun => {
  const result = suitUp({
    agents: [
      { hero: cardId("08001a"), aspect: "aggression" },
      { hero: cardId("10001a"), aspect: "protection" },
    ],
    seed: 7,
    now,
    id,
  });
  if (!result.ok) throw new Error(result.problems.join("; "));
  return result.run;
};

describe("the Endeavor run store", () => {
  test("creates a run, loads it back, and refuses a second run with the same id", async () => {
    const storage = new MemoryEndeavorStorage();
    const run = aRun("run-1");

    const created = await storage.create(run);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    // `create` answers the record as stored: its own write token, revision 1, everything else untouched.
    expect(created.run).toEqual({ ...run, writeId: created.run.writeId });
    expect(await storage.load("run-1")).toEqual(created.run);

    expect(await storage.create(aRun("run-1"))).toEqual({ ok: false, reason: "exists" });
    expect(await storage.load("run-1")).toEqual(created.run);
  });

  test("a whole-record write bumps the revision and the write token", async () => {
    const storage = new MemoryEndeavorStorage();
    const run = aRun("run-1");
    await storage.create(run);

    const written = await storage.put({ ...run, seed: 99 });
    expect(written.revision).toBe(2);
    expect(written.writeId).not.toBe(run.writeId);
    expect((await storage.load("run-1"))?.seed).toBe(99);
  });

  test("a conditional write refuses a stale token and writes nothing", async () => {
    const storage = new MemoryEndeavorStorage();
    const run = aRun("run-1");
    await storage.create(run);
    const stale = { revision: run.revision, writeId: run.writeId };
    await storage.put({ ...run, seed: 2 }); // someone else's write lands first

    const refused = await storage.putIfRevision({ ...run, seed: 3 }, stale);
    expect(refused).toEqual({ ok: false, reason: "conflict" });
    expect((await storage.load("run-1"))?.seed).toBe(2);
  });

  test("a conditional write with the current token lands, one revision on", async () => {
    const storage = new MemoryEndeavorStorage();
    const created = await storage.create(aRun("run-1"));
    if (!created.ok) throw new Error("unreachable");

    const written = await storage.putIfRevision(
      { ...created.run, seed: 5 },
      { revision: created.run.revision, writeId: created.run.writeId },
    );
    expect(written.ok).toBe(true);
    if (!written.ok) return;
    expect(written.run.revision).toBe(2);
    expect(written.run.seed).toBe(5);
  });

  test("lists summaries newest first, with the name the run was created with", async () => {
    const storage = new MemoryEndeavorStorage();
    await storage.create(aRun("older", "2026-12-01T10:00:00.000Z"));
    await storage.create(aRun("newer", NOW));

    expect(await storage.list()).toEqual([
      { id: "newer", name: "Black Widow & Hulk · 2026-12-08", createdAt: NOW },
      { id: "older", name: "Black Widow & Hulk · 2026-12-01", createdAt: "2026-12-01T10:00:00.000Z" },
    ]);
  });

  test("deletes a run and reports whether there was one", async () => {
    const storage = new MemoryEndeavorStorage();
    await storage.create(aRun("run-1"));
    expect(await storage.remove("run-1")).toBe(true);
    expect(await storage.load("run-1")).toBeNull();
    expect(await storage.remove("run-1")).toBe(false);
  });
});
