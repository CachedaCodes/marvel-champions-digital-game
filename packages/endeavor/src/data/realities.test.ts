import { describe, expect, it } from "vitest";
import {
  DROP_ZONES,
  ENCOUNTER_GROUPS,
  ENCOUNTER_MODULAR_SETS,
  IMPLEMENTED_DZS,
  IMPLEMENTED_REALITIES,
  INFLUENCE_LOOT_TIER,
  INFLUENCE_SLOTS,
  REALITIES,
  dropZoneOf,
  encounterGroupOf,
  influenceTierOf,
  isHeroicDifficulty,
  isImplementedDropZone,
  isImplementedTier,
  nextInfluenceCellOf,
  nextInfluenceTierOf,
  slotsMatchingDz,
  type DropZoneNumber,
  type LootTier,
} from "./realities.js";

const LOOT = /^L-[1-8]$/;

describe("the 60 Reality × DZ rows", () => {
  it("prints six Realities, ten Drop Zones each", () => {
    expect(REALITIES).toHaveLength(6);
    for (const reality of REALITIES) {
      expect(reality.dzs).toHaveLength(10);
      expect(reality.dzs.map((row) => row.dz)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    }
    expect(DROP_ZONES).toHaveLength(60);
  });

  it("gives every row an XP award and three Loot Tiers", () => {
    for (const row of DROP_ZONES) {
      expect(row.xp, `${row.reality}/DZ-${row.dz}`).toBeGreaterThan(0);
      expect(row.loot).toHaveLength(3);
      for (const tier of row.loot) expect(tier, `${row.reality}/DZ-${row.dz}`).toMatch(LOOT);
      expect(row.scenarioIds.length, `${row.reality}/DZ-${row.dz}`).toBeGreaterThan(0);
    }
  });

  it("reads Reality 01 off the rewards chart", () => {
    const row = (dz: DropZoneNumber) => dropZoneOf(1, dz)!;
    expect(row(1)).toMatchObject({ xp: 200, difficulty: "standard", loot: ["L-2", "L-1", "L-1"] });
    expect(row(2)).toMatchObject({ xp: 250, difficulty: "standard", loot: ["L-2", "L-2", "L-1"] });
    expect(row(3)).toMatchObject({ xp: 300, difficulty: "standard", loot: ["L-3", "L-2", "L-2"] });
    expect(row(6)).toMatchObject({ xp: 300, difficulty: "standard-ii", loot: ["L-4", "L-2", "L-2"] });
    expect(row(10)).toMatchObject({ xp: 600, difficulty: "standard-ii", loot: ["L-5", "L-5", "L-4"] });
  });

  it("carries the printed difficulty bands across the six Realities", () => {
    const labels = (reality: number) =>
      REALITIES.find((entry) => entry.number === reality)!.dzs.map((row) => row.difficulty);
    expect(labels(1)).toEqual([
      "standard",
      "standard",
      "standard",
      "standard",
      "standard",
      "standard-ii",
      "standard-ii",
      "standard-ii",
      "standard-ii",
      "standard-ii",
    ]);
    expect(labels(2).slice(0, 5)).toEqual(Array<string>(5).fill("standard-ii"));
    expect(labels(2).slice(5)).toEqual(Array<string>(5).fill("expert"));
    expect(labels(3).slice(0, 5)).toEqual(Array<string>(5).fill("expert"));
    expect(labels(3).slice(5)).toEqual(Array<string>(5).fill("expert-ii"));
    expect(labels(4).slice(0, 5)).toEqual(Array<string>(5).fill("expert-ii"));
    expect(labels(4).slice(5)).toEqual(Array<string>(5).fill("heroic-i"));
    expect(labels(5).slice(0, 5)).toEqual(Array<string>(5).fill("heroic-i"));
    expect(labels(5).slice(5)).toEqual(Array<string>(5).fill("heroic-ii"));
    expect(labels(6).slice(0, 5)).toEqual(Array<string>(5).fill("heroic-ii"));
    expect(labels(6).slice(5)).toEqual(Array<string>(5).fill("heroic-iii"));
  });

  it("implements every Standard and Expert row of the campaign, and no Heroic row", () => {
    const implemented = DROP_ZONES.filter((row) => row.implemented);
    expect(IMPLEMENTED_REALITIES).toEqual([1, 2, 3, 4]);
    expect(implemented).toHaveLength(35);
    // The build stops at the end of the Expert II rows: every row it leaves out prints a Heroic variant.
    expect(implemented.filter((row) => isHeroicDifficulty(row.difficulty))).toEqual([]);
    for (const reality of [1, 2, 3] as const) {
      for (let dz = 1; dz <= 10; dz++) expect(dropZoneOf(reality, dz)!.implemented, `${reality}/${dz}`).toBe(true);
    }
    for (let dz = 1; dz <= 5; dz++) expect(dropZoneOf(4, dz)!.implemented, `4/${dz}`).toBe(true);
    for (let dz = 6; dz <= 10; dz++) expect(dropZoneOf(4, dz)!.implemented, `4/${dz}`).toBe(false);
    expect(IMPLEMENTED_DZS[4]).toEqual([1, 2, 3, 4, 5]);
    expect(isImplementedDropZone(3, 10)).toBe(true);
    expect(isImplementedDropZone(4, 5)).toBe(true);
    expect(isImplementedDropZone(4, 6)).toBe(false);
    expect(isImplementedDropZone(5, 1)).toBe(false);
    // A tier is playable only when all three of its printed slots can be filled by an implemented row.
    expect(isImplementedTier(4, "C")).toBe(true);
    expect(isImplementedTier(4, "B")).toBe(true);
    expect(isImplementedTier(4, "A")).toBe(false);
    expect(isImplementedTier(4, "S")).toBe(false);
    expect(isImplementedTier(6, "C")).toBe(false);
    expect(isImplementedTier(3, "S")).toBe(true);
  });

  it("repeats each Reality's DZ-6..10 row as the next Reality's DZ-1..5, as the chart prints it", () => {
    // The chart's vertical arrows: Reality 01's Standard II block is Reality 02's Standard II block, and so on down
    // the page. Only Reality 06's Heroic III block has no successor.
    for (let reality = 1; reality < 6; reality++) {
      for (let dz = 1; dz <= 5; dz++) {
        const upper = dropZoneOf(reality, dz + 5)!;
        const lower = dropZoneOf(reality + 1, dz)!;
        expect({ xp: lower.xp, difficulty: lower.difficulty, loot: lower.loot }, `${reality}+/${dz}`).toEqual({
          xp: upper.xp,
          difficulty: upper.difficulty,
          loot: upper.loot,
        });
      }
    }
  });
});

describe("the printed encounter lists", () => {
  it("has one list per printed DZ and repeats it at DZ-6..10", () => {
    expect(Object.keys(ENCOUNTER_GROUPS)).toEqual(["1", "2", "3", "4", "5"]);
    for (let dz = 1; dz <= 10; dz++) expect(encounterGroupOf(dz as DropZoneNumber)).toBe(((dz - 1) % 5) + 1);
    for (const row of DROP_ZONES) {
      expect(row.scenarioIds).toBe(ENCOUNTER_GROUPS[row.encounterGroup].scenarioIds);
      expect(row.optionalScenarioIds).toBe(ENCOUNTER_GROUPS[row.encounterGroup].optionalScenarioIds);
    }
    expect(dropZoneOf(1, 1)!.scenarioIds).toEqual(dropZoneOf(1, 6)!.scenarioIds);
    expect(dropZoneOf(6, 5)!.scenarioIds).toEqual(dropZoneOf(1, 5)!.scenarioIds);
  });

  it("reads Reality 01's first three lists as the H.E.R.O. document prints them", () => {
    expect(dropZoneOf(1, 1)!.scenarioIds).toEqual(["risky-business", "rhino", "breakout"]);
    expect(dropZoneOf(1, 2)!.scenarioIds).toEqual([
      "absorbing-man",
      "crossbones",
      "sandman",
      "sinister-six",
      "taskmaster",
      "the-hood",
    ]);
    expect(dropZoneOf(1, 3)!.scenarioIds).toEqual([
      "brotherhood-of-badoon",
      "ebony-maw",
      "klaw",
      "kang",
      "ultron",
      "venom",
    ]);
  });

  it("keeps Ronan the Accuser as DZ-5's optional encounter", () => {
    expect(ENCOUNTER_GROUPS[5].optionalScenarioIds).toEqual(["ronan-the-accuser"]);
    expect(ENCOUNTER_GROUPS[4].optionalScenarioIds).toEqual([]);
  });

  it("names the printed modular sets of every encounter, optional ones included", () => {
    for (const row of DROP_ZONES) {
      for (const id of [...row.scenarioIds, ...row.optionalScenarioIds]) {
        expect(ENCOUNTER_MODULAR_SETS, `${row.reality}/DZ-${row.dz}: ${id}`).toHaveProperty([id]);
      }
    }
  });
});

describe("the influence columns", () => {
  it("has three slots in each of the four Hero Tiers", () => {
    for (const tier of ["C", "B", "A", "S"] as const) {
      expect(INFLUENCE_SLOTS.filter((slot) => slot.tier === tier).map((slot) => slot.slot)).toEqual([1, 2, 3]);
    }
    // The slot list and the DZ tier rule are two statements of one fact: every DZ belongs to a slot of its own tier,
    // and the middle B/S slots deliberately accept two DZs. A slot that named DZ-6 under Tier B would fail here.
    for (const slot of INFLUENCE_SLOTS) {
      for (const dz of slot.dzs) expect(influenceTierOf(dz)).toBe(slot.tier);
    }
    for (let dz = 1; dz <= 10; dz++) {
      const slots = INFLUENCE_SLOTS.filter((slot) => slot.dzs.includes(dz as DropZoneNumber));
      expect(slots.length, `DZ-${dz}`).toBeGreaterThanOrEqual(1);
      expect(new Set(slots.map((slot) => slot.tier)), `DZ-${dz}`).toEqual(
        new Set([influenceTierOf(dz as DropZoneNumber)]),
      );
    }
  });

  it("fills a DZ's own slot before the shared middle slot", () => {
    // DZ-4's own box first, then `DZ 4/5`; DZ-5's own box (slot 3) first, then the shared one.
    expect(slotsMatchingDz("B", 4).map((slot) => slot.slot)).toEqual([1, 2]);
    expect(slotsMatchingDz("B", 5).map((slot) => slot.slot)).toEqual([3, 2]);
    expect(slotsMatchingDz("S", 9).map((slot) => slot.slot)).toEqual([1, 2]);
    expect(slotsMatchingDz("S", 10).map((slot) => slot.slot)).toEqual([3, 2]);
    // Tier C and Tier A have no shared box.
    expect(slotsMatchingDz("C", 3).map((slot) => slot.slot)).toEqual([3]);
    expect(slotsMatchingDz("A", 7).map((slot) => slot.slot)).toEqual([2]);
  });

  it("reveals the next tier, and after Tier S the next Reality's Tier C", () => {
    expect(nextInfluenceTierOf("C")).toBe("B");
    expect(nextInfluenceTierOf("B")).toBe("A");
    expect(nextInfluenceTierOf("A")).toBe("S");
    expect(nextInfluenceTierOf("S")).toBe("C");
    expect(nextInfluenceCellOf(1, "C")).toEqual({ reality: 1, tier: "B" });
    expect(nextInfluenceCellOf(1, "S")).toEqual({ reality: 2, tier: "C" });
    expect(nextInfluenceCellOf(6, "A")).toEqual({ reality: 6, tier: "S" });
    expect(nextInfluenceCellOf(6, "S")).toBeNull();
  });

  it("pays L-2…L-5 for the Loot alternative, by checkbox tier", () => {
    expect(INFLUENCE_LOOT_TIER).toEqual({ C: "L-2", B: "L-3", A: "L-4", S: "L-5" });
  });

  it("models DZ 4/5 and DZ 9/10 as two acceptable numbers on one slot, never a hybrid DZ", () => {
    const middle = (tier: "B" | "S") => INFLUENCE_SLOTS.find((slot) => slot.tier === tier && slot.slot === 2)!;
    expect(middle("B").dzs).toEqual([4, 5]);
    expect(middle("S").dzs).toEqual([9, 10]);
    // Every slot names real Drop Zone numbers; no slot invents an id such as "4/5".
    for (const slot of INFLUENCE_SLOTS) for (const dz of slot.dzs) expect(Number.isInteger(dz)).toBe(true);
  });
});

describe("loot tiers", () => {
  it("uses only the eight printed tiers", () => {
    const seen = new Set<LootTier>(DROP_ZONES.flatMap((row) => row.loot));
    expect([...seen].sort()).toEqual(["L-1", "L-2", "L-3", "L-4", "L-5", "L-6", "L-7", "L-8"]);
  });
});
