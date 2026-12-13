import "fake-indexeddb/auto";
import { describe, expect, test } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import {
  ASSET_POOL_ENTRIES,
  bucketKeyOf,
  bucketSupply,
  buyOffer,
  countedCardsOf,
  equipAsset,
  launchEncounter,
  restockShop,
  starterPackageOf,
  tierCHeroesOf,
  type EndeavorAgent,
  type EndeavorRun,
} from "@mc/endeavor";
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

  test("restocks, saves, and reloads the same shop, roll log and RNG through a second service", async () => {
    const factory = new IDBFactory();
    const service = new EndeavorService({
      storage: new IdbEndeavorStorage(factory),
      now: () => NOW,
      seed: () => 4242,
    });
    const created = await service.createRun(CHOICES);
    if (!created.ok) throw new Error("the run should have been created");
    // The shop is empty until a Restock: opening a run draws nothing (the package's own tests hold that half).
    expect(created.run.shared.shop.spaces.B.state).toBe("unrestocked");
    expect(created.run.shared.rolls).toEqual([]);

    const restocked = restockShop(created.run);
    const saved = await service.saveRun(restocked);
    if (!saved.ok) throw new Error("the first save over the stored run should have matched");
    expect(saved.run.revision).toBe(created.run.revision + 1);

    // A second service over the same database is a reload: the shop, every roll and the random state come back as saved.
    const reloaded = await new EndeavorService({ storage: new IdbEndeavorStorage(factory) }).loadRun(created.run.id);
    expect(reloaded?.shared.shop).toEqual(saved.run.shared.shop);
    expect(reloaded?.shared.rolls).toEqual(saved.run.shared.rolls);
    expect(reloaded?.shared.rng).toEqual(saved.run.shared.rng);
    expect(reloaded?.shared.rolls.length).toBeGreaterThanOrEqual(3);
    expect(reloaded).toEqual(saved.run);
  });

  test("buys an offer and equips it, and a second service reloads the XP, both Asset lists, the deck and the history", async () => {
    const factory = new IDBFactory();
    const service = new EndeavorService({ storage: new IdbEndeavorStorage(factory), now: () => NOW, seed: () => 4242 });
    const created = await service.createRun(CHOICES);
    if (!created.ok) throw new Error("the run should have been created");

    // A Basic card neither package deals, so the purchase is the deck's only copy of it.
    const dealt = new Set([...starterPackageOf("aggression"), ...starterPackageOf("protection")].map(String));
    const bought = ASSET_POOL_ENTRIES.find(
      (entry) =>
        entry.aspect === "basic" && entry.cardTier === "C" && entry.quantity > 0 && !dealt.has(String(entry.cardId)),
    )!;
    const key = bucketKeyOf(bought);
    const copies = bucketSupply(created.run.shared.assetPool, key);

    // A run with the XP to spend and a shop holding that offer: ticket 06 grants XP and ticket 03 rolls offers.
    const seeded: EndeavorRun = {
      ...created.run,
      agents: [{ ...created.run.agents[0], xp: 1000 }, created.run.agents[1]] as [EndeavorAgent, EndeavorAgent],
      shared: {
        ...created.run.shared,
        shop: {
          spaces: {
            ...created.run.shared.shop.spaces,
            B: { tier: "B", state: "offered", aspect: bought.aspect, cardId: bought.cardId, cardTier: bought.cardTier },
          },
        },
      },
    };
    const stored = await service.saveRun(seeded);
    if (!stored.ok) throw new Error("the seeded run should have been saved over the created one");
    expect(service.timestamp()).toBe(new Date(NOW).toISOString());

    const purchase = buyOffer(stored.run, { agent: "A1", tier: "B", at: service.timestamp() });
    if (!purchase.ok) throw new Error(purchase.problems.map((problem) => problem.message).join("; "));
    const [asset] = purchase.run.agents[0].generalAssets;
    if (!asset) throw new Error("the purchase added no Asset");
    const equipped = equipAsset(purchase.run, "A1", asset, service.timestamp());
    if (!equipped.ok) throw new Error(equipped.problems.map((problem) => problem.message).join("; "));

    const saved = await service.saveRun(equipped.run);
    if (!saved.ok) throw new Error("the deck save should have matched");

    // A second service over the same database is a reload: everything the two writes changed comes back as saved.
    const reloaded = await new EndeavorService({ storage: new IdbEndeavorStorage(factory) }).loadRun(created.run.id);
    expect(reloaded).toEqual(saved.run);
    const agent = reloaded!.agents[0];
    expect(agent.xp).toBe(750);
    expect(agent.generalAssets).toEqual([]);
    expect(agent.deckAssets).toHaveLength(26);
    expect(countedCardsOf(agent.deck)).toBe(41);
    expect(agent.deck.cards.find((line) => String(line.cardId) === String(bought.cardId))?.quantity).toBe(1);
    expect(bucketSupply(reloaded!.shared.assetPool, key)).toBe(copies - 1);
    // The first purchase trails its Solo Operations achievement payment (ticket 21).
    expect(reloaded!.history.map((event) => event.kind)).toEqual(["purchase", "achievement", "equip"]);
    expect(reloaded!.history[0]).toMatchObject({
      n: 1,
      at: service.timestamp(),
      agent: "A1",
      detail: { bucket: key, cost: 250 },
    });
  });

  test("a save from a stale token reports a conflict and writes nothing", async () => {
    const factory = new IDBFactory();
    const service = new EndeavorService({ storage: new IdbEndeavorStorage(factory), now: () => NOW, seed: () => 7 });
    const created = await service.createRun(CHOICES);
    if (!created.ok) throw new Error("the run should have been created");
    const first = await service.saveRun(created.run);
    if (!first.ok) throw new Error("the first save over the stored run should have matched");

    // The same object again is the token before the write: the newer record is left exactly as it was.
    expect(await service.saveRun(created.run)).toEqual({ ok: false, reason: "conflict" });
    expect(await service.loadRun(created.run.id)).toEqual(first.run);
  });

  test("deletes a run written by another schema on load, so it is never offered", async () => {
    const factory = new IDBFactory();
    const storage = new IdbEndeavorStorage(factory);
    const service = new EndeavorService({ storage, now: () => NOW, seed: () => 1 });
    const created = await service.createRun(CHOICES);
    if (!created.ok) throw new Error("the run should have been created");
    // Version 1 has no `shared`: a field this build reads on every draw, so the record is deleted rather than migrated.
    await storage.put({ ...created.run, schemaVersion: 1 });

    expect(await service.loadRun(created.run.id)).toBeNull();
    expect(await storage.load(created.run.id)).toBeNull();
    expect(await service.listRuns()).toEqual([]);
  });

  test("the shelf lists only this build's runs, deleting a stale row as it goes", async () => {
    const factory = new IDBFactory();
    const storage = new IdbEndeavorStorage(factory);
    const service = new EndeavorService({ storage, now: () => NOW, seed: () => 1 });
    const stale = await service.createRun(CHOICES);
    const fresh = await service.createRun(CHOICES);
    if (!stale.ok || !fresh.ok) throw new Error("both legal runs should have been created");
    await storage.put({ ...stale.run, modeVersion: "1" });

    expect((await service.listRuns()).map((run) => run.id)).toEqual([fresh.run.id]);
    expect(await storage.load(stale.run.id)).toBeNull();
  });

  test("finds the run waiting on a launched Encounter, and only that run", async () => {
    const factory = new IDBFactory();
    const storage = new IdbEndeavorStorage(factory);
    const service = new EndeavorService({ storage, now: () => NOW, seed: () => 7 });
    const created = await service.createRun(CHOICES);
    if (!created.ok) throw new Error("the run should have been created");
    const launched = launchEncounter(
      created.run,
      { reality: 1, dz: 1, scenarioId: "rhino", modularSetIds: ["bomb_scare"], rewardModularSetIds: ["bomb_scare"] },
      new Date(NOW).toISOString(),
    );
    if (!launched.ok) throw new Error("the launch should have been accepted");
    const saved = await service.saveRun(launched.run);
    if (!saved.ok) throw new Error("the run should have been saved");

    expect((await service.runForNode(`${created.run.id}/R-01/DZ-1/1`))?.id).toBe(created.run.id);
    expect(await service.runForNode(`${created.run.id}/R-01/DZ-1/2`)).toBeNull();
  });
});
