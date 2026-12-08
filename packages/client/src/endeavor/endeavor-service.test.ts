import "fake-indexeddb/auto";
import { describe, expect, test } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { tierCHeroesOf } from "@mc/endeavor";
import { EndeavorService } from "./endeavor-service.js";
import { IdbEndeavorStorage } from "./idb-endeavor-storage.js";

const ROSTER = tierCHeroesOf();
const NOW = Date.UTC(2026, 11, 8, 12, 0, 0);

/** A run with two different Tier-C heroes and one of each starting Aspect: the legal Suit-Up choice set. */
const CHOICES = [
  { hero: ROSTER[0]!.id, aspect: "aggression" as const },
  { hero: ROSTER[1]!.id, aspect: "protection" as const },
] as const;

describe("the Endeavor service lifecycle", () => {
  test("creates a run, persists it, reloads the same run from storage and deletes it", async () => {
    const factory = new IDBFactory();
    const service = new EndeavorService({
      storage: new IdbEndeavorStorage(factory),
      now: () => NOW,
      seed: () => 4242,
    });

    const created = await service.createRun(CHOICES);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.run.seed).toBe(4242);
    expect(created.run.createdAt).toBe(new Date(NOW).toISOString());
    expect(created.run.name).toContain(" · 2026-12-08");
    // Each Agent's starting deck is the 40-card Suit-Up deck the package validates.
    for (const agent of created.run.agents) {
      expect(agent.deck.cards.reduce((total, line) => total + line.quantity, 0)).toBe(40);
    }

    // The listing names it, and a fresh service over the same database reads back exactly the stored row.
    expect(await service.listRuns()).toEqual([
      { id: created.run.id, name: created.run.name, createdAt: created.run.createdAt },
    ]);
    const reloaded = await new EndeavorService({ storage: new IdbEndeavorStorage(factory) }).loadRun(created.run.id);
    expect(reloaded).toEqual(created.run);

    expect(await service.deleteRun(created.run.id)).toBe(true);
    expect(await service.loadRun(created.run.id)).toBeNull();
    expect(await service.listRuns()).toEqual([]);
  });

  test("refuses two Agents with the same hero, or the same Aspect, and stores nothing", async () => {
    const factory = new IDBFactory();
    const service = new EndeavorService({ storage: new IdbEndeavorStorage(factory), seed: () => 1 });
    const sameHero = await service.createRun([
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[0]!.id, aspect: "protection" },
    ]);
    expect(sameHero.ok).toBe(false);
    const sameAspect = await service.createRun([
      { hero: ROSTER[0]!.id, aspect: "aggression" },
      { hero: ROSTER[1]!.id, aspect: "aggression" },
    ]);
    expect(sameAspect.ok).toBe(false);
    expect(await service.listRuns()).toEqual([]);
  });

  test("gives each run its own seed and id, so two runs of one choice set are two rows", async () => {
    const service = new EndeavorService({
      storage: new IdbEndeavorStorage(new IDBFactory()),
      now: () => NOW,
      seed: () => 1,
    });
    const first = await service.createRun(CHOICES);
    const second = await service.createRun(CHOICES);
    if (!first.ok || !second.ok) throw new Error("both legal runs should have been created");
    expect(first.run.id).not.toBe(second.run.id);
    expect(await service.listRuns()).toHaveLength(2);
  });
});
