import { describe, expect, it } from "vitest";
import {
  DROP_ZONES,
  ENCOUNTER_GROUPS,
  INFLUENCE_SLOTS,
  PLAYABLE_DZS,
  REALITIES,
  dropZoneOf,
  encounterGroupOf,
  influenceTierOf,
  isPlayableDropZone,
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

  it("makes only Reality 01 DZ-1..3 playable in this slice", () => {
    const playable = DROP_ZONES.filter((row) => row.playable).map((row) => `${row.reality}/${row.dz}`);
    expect(playable).toEqual(PLAYABLE_DZS.map((dz) => `1/${dz}`));
    expect(isPlayableDropZone(1, 4)).toBe(false);
    expect(isPlayableDropZone(2, 1)).toBe(false);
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
});

describe("the influence columns", () => {
  it("has three slots in each of the four Hero Tiers", () => {
    for (const tier of ["C", "B", "A", "S"] as const) {
      expect(INFLUENCE_SLOTS.filter((slot) => slot.tier === tier).map((slot) => slot.slot)).toEqual([1, 2, 3]);
    }
    for (let dz = 1; dz <= 10; dz++) {
      expect(influenceTierOf(dz as DropZoneNumber)).toBe(dz <= 3 ? "C" : dz <= 5 ? "B" : dz <= 8 ? "A" : "S");
    }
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
