import { describe, expect, test } from "vitest";
import { ASSET_POOL_ENTRIES, POOL_ASPECTS } from "./assetPool.js";
import {
  ACHIEVEMENT_BLOCKS,
  ACHIEVEMENT_LINES,
  achievementBlockOf,
  achievementLineOf,
  achievementLinesOfBlock,
  type AchievementBlockId,
} from "./achievements.js";
import { ENCOUNTER_GROUPS } from "./realities.js";
import { MODULAR_SET_TIERS } from "./modularSets.js";

/**
 * The p. 13 transcription (ticket 21), checksummed against the printed page the way `assetPool.test.ts` checksums
 * p. 14: the six blocks and their Decorations, every line's printed words and right-hand reward, and the structural
 * goal each line carries. The expected tables below are written from the page, not derived from the data module, so
 * a dropped line or a misread number fails here instead of quietly shrinking the page.
 */
describe("the printed Achievements page (p. 13)", () => {
  test("prints six blocks with their Decorations, in reading order", () => {
    expect(ACHIEVEMENT_BLOCKS.map((block) => [block.id, block.printedTitle, block.printedDecoration])).toEqual([
      ["solo-operations", "SOLO OPERATIONS", "HELICARRIER OPERATIONS"],
      ["assets", "ASSETS", "TOOLS OF THE TRADE"],
      ["encounters-standard", "ENCOUNTERS", "COMBAT DISTINGUISHED"],
      ["encounters-expert", "ENCOUNTERS", "COMBAT VETERAN"],
      ["modular-sets", "MODULAR SETS", "KEEPER OF THE PEACE"],
      ["realities", "REALITIES", "VICTORY!"],
    ]);
    expect(achievementBlockOf("assets").intro).toBe("Completed Asset Pool Checklists.");
    expect(achievementBlockOf("solo-operations").intro).toBe("Each agent gains separately upon completion.");
    expect(ACHIEVEMENT_BLOCKS.map((block) => block.decoration)).toEqual([
      "Helicarrier Operations",
      "Tools of the Trade",
      "Combat Distinguished",
      "Combat Veteran",
      "Keeper of the Peace",
      "Victory!",
    ]);
  });

  test("prints 48 lines with stable unique ids", () => {
    expect(ACHIEVEMENT_LINES).toHaveLength(48);
    const ids = ACHIEVEMENT_LINES.map((line) => line.id);
    expect(new Set(ids).size).toBe(48);
    const byBlock: Readonly<Record<AchievementBlockId, number>> = {
      "solo-operations": 7,
      assets: 5,
      "encounters-standard": 10,
      "encounters-expert": 10,
      "modular-sets": 10,
      realities: 6,
    };
    for (const [block, count] of Object.entries(byBlock)) {
      expect(achievementLinesOfBlock(block as AchievementBlockId), block).toHaveLength(count);
    }
    // Solo Operations are the printed exception: two checkboxes per line, each Agent on their own.
    expect(ACHIEVEMENT_LINES.filter((line) => line.scope === "solo").map((line) => line.block)).toEqual([
      "solo-operations",
      "solo-operations",
      "solo-operations",
      "solo-operations",
      "solo-operations",
      "solo-operations",
      "solo-operations",
    ]);
    expect(ACHIEVEMENT_LINES.filter((line) => line.scope === "both")).toHaveLength(41);
  });

  test("transcribes Solo Operations exactly, Loot Tiers included", () => {
    const solo = achievementLinesOfBlock("solo-operations");
    expect(solo.map((line) => [line.printedLine, line.reward])).toEqual([
      ["Purchase your first asset from the Helicarrier vendor.", { kind: "loot", lootTier: "L-3" }],
      ["Purchase your first S-Tier asset from the Helicarrier vendor.", { kind: "loot", lootTier: "L-4" }],
      ["Purchase your first R&D Package.", { kind: "loot", lootTier: "L-4" }],
      ["Recruit your first new Hero.", { kind: "loot", lootTier: "L-4" }],
      ["Learn a new Aspect.", { kind: "loot", lootTier: "L-4" }],
      ["Use a LMD in an encounter.", { kind: "loot", lootTier: "L-5" }],
      ["Use an Advanced LMD and Win!", { kind: "loot", lootTier: "L-7" }],
    ]);
    expect(solo.map((line) => line.id)).toEqual([
      "first-purchase",
      "first-s-tier-purchase",
      "first-r-and-d-package",
      "first-recruit",
      "learn-a-new-aspect",
      "use-a-lmd",
      "use-an-advanced-lmd-and-win",
    ]);
  });

  test("transcribes Assets as one 1,000 XP line per pool Aspect", () => {
    const assets = achievementLinesOfBlock("assets");
    expect(assets.map((line) => [line.printedLine, line.reward, line.goal])).toEqual([
      ["Collect all Basic Assets.", { kind: "xp", amount: 1000 }, { kind: "collect-all-aspect", aspect: "basic" }],
      [
        "Collect all Protection Assets.",
        { kind: "xp", amount: 1000 },
        { kind: "collect-all-aspect", aspect: "protection" },
      ],
      [
        "Collect all Leadership Assets.",
        { kind: "xp", amount: 1000 },
        { kind: "collect-all-aspect", aspect: "leadership" },
      ],
      [
        "Collect all Aggression Assets.",
        { kind: "xp", amount: 1000 },
        { kind: "collect-all-aspect", aspect: "aggression" },
      ],
      ["Collect all Justice Assets.", { kind: "xp", amount: 1000 }, { kind: "collect-all-aspect", aspect: "justice" }],
    ]);
    // The checklist each line completes is the pool page's own Aspect buckets.
    for (const aspect of POOL_ASPECTS) {
      expect(ASSET_POOL_ENTRIES.some((entry) => entry.aspect === aspect)).toBe(true);
      expect(assets.some((line) => line.goal.kind === "collect-all-aspect" && line.goal.aspect === aspect)).toBe(true);
    }
  });

  test("transcribes Encounters Standard and Standard II with every XP award and checklist", () => {
    const standard = achievementLinesOfBlock("encounters-standard");
    expect(standard.map((line) => [line.printedLine, line.reward])).toEqual([
      ["Complete Any 2 DZ-1 Encounters", { kind: "xp", amount: 150 }],
      ["Complete Any 3 DZ-2 Encounters", { kind: "xp", amount: 250 }],
      ["Complete Any 3 DZ-3 Encounters", { kind: "xp", amount: 350 }],
      ["Complete Any 3 DZ-4 Encounters", { kind: "xp", amount: 450 }],
      ["Complete Any 3 DZ-5 Encounters", { kind: "xp", amount: 550 }],
      ["Complete All DZ-6/1 Encounters", { kind: "xp", amount: 400 }],
      ["Complete All DZ-7/2 Encounters", { kind: "xp", amount: 500 }],
      ["Complete All DZ-8/3 Encounters", { kind: "xp", amount: 600 }],
      ["Complete All DZ-9/4 Encounters", { kind: "xp", amount: 700 }],
      ["Complete All DZ-10/5 Encounters", { kind: "xp", amount: 1000 }],
    ]);
    expect(standard.map((line) => line.checklist)).toEqual([
      ...Array(5).fill("STANDARD (Agent #1 H.E.R.O. Checklist)"),
      ...Array(5).fill("STANDARD II (Agent #1 H.E.R.O. Checklist)"),
    ]);
    expect(standard.map((line) => line.goal)).toEqual([
      { kind: "encounter-any", band: "standard", group: 1, count: 2 },
      { kind: "encounter-any", band: "standard", group: 2, count: 3 },
      { kind: "encounter-any", band: "standard", group: 3, count: 3 },
      { kind: "encounter-any", band: "standard", group: 4, count: 3 },
      { kind: "encounter-any", band: "standard", group: 5, count: 3 },
      { kind: "encounter-all", band: "standard-ii", group: 1 },
      { kind: "encounter-all", band: "standard-ii", group: 2 },
      { kind: "encounter-all", band: "standard-ii", group: 3 },
      { kind: "encounter-all", band: "standard-ii", group: 4 },
      { kind: "encounter-all", band: "standard-ii", group: 5 },
    ]);
  });

  test("transcribes Encounters Expert and Expert II+ with every XP award and checklist", () => {
    const expert = achievementLinesOfBlock("encounters-expert");
    expect(expert.map((line) => [line.printedLine, line.reward])).toEqual([
      ["Complete Any 2 DZ-1 Encounters", { kind: "xp", amount: 350 }],
      ["Complete Any 3 DZ-2 Encounters", { kind: "xp", amount: 450 }],
      ["Complete Any 3 DZ-3 Encounters", { kind: "xp", amount: 550 }],
      ["Complete Any 3 DZ-4 Encounters", { kind: "xp", amount: 650 }],
      ["Complete Any 3 DZ-5 Encounters", { kind: "xp", amount: 750 }],
      ["Complete All DZ-6/1 Encounters", { kind: "xp", amount: 700 }],
      ["Complete All DZ-7/2 Encounters", { kind: "xp", amount: 800 }],
      ["Complete All DZ-8/3 Encounters", { kind: "xp", amount: 900 }],
      ["Complete All DZ-9/4 Encounters", { kind: "xp", amount: 1000 }],
      ["Complete All DZ-10/5 Encounters", { kind: "xp", amount: 1000 }],
    ]);
    expect(expert.map((line) => line.checklist)).toEqual([
      ...Array(5).fill("EXPERT (Agent #2 H.E.R.O. Checklist)"),
      ...Array(5).fill("EXPERT II+ (Agent #2 H.E.R.O. Checklist)"),
    ]);
    expect(expert.map((line) => line.goal)).toEqual([
      { kind: "encounter-any", band: "expert", group: 1, count: 2 },
      { kind: "encounter-any", band: "expert", group: 2, count: 3 },
      { kind: "encounter-any", band: "expert", group: 3, count: 3 },
      { kind: "encounter-any", band: "expert", group: 4, count: 3 },
      { kind: "encounter-any", band: "expert", group: 5, count: 3 },
      { kind: "encounter-all", band: "expert-ii", group: 1 },
      { kind: "encounter-all", band: "expert-ii", group: 2 },
      { kind: "encounter-all", band: "expert-ii", group: 3 },
      { kind: "encounter-all", band: "expert-ii", group: 4 },
      { kind: "encounter-all", band: "expert-ii", group: 5 },
    ]);
  });

  test("transcribes Modular Sets on both checklists, tiers M-1 to M-5", () => {
    const modular = achievementLinesOfBlock("modular-sets");
    expect(modular.map((line) => [line.printedLine, line.reward])).toEqual([
      ["Complete All M-1 Modular Sets", { kind: "xp", amount: 150 }],
      ["Complete All M-2 Modular Sets", { kind: "xp", amount: 250 }],
      ["Complete All M-3 Modular Sets", { kind: "xp", amount: 350 }],
      ["Complete All M-4 Modular Sets", { kind: "xp", amount: 450 }],
      ["Complete All M-5 Modular Sets", { kind: "xp", amount: 500 }],
      ["Complete All M-1 Modular Sets", { kind: "xp", amount: 300 }],
      ["Complete All M-2 Modular Sets", { kind: "xp", amount: 500 }],
      ["Complete All M-3 Modular Sets", { kind: "xp", amount: 700 }],
      ["Complete All M-4 Modular Sets", { kind: "xp", amount: 900 }],
      ["Complete All M-5 Modular Sets", { kind: "xp", amount: 1000 }],
    ]);
    expect(modular.map((line) => line.checklist)).toEqual([
      ...Array(5).fill("STANDARD / STANDARD II (Agent #1 Checklist)"),
      ...Array(5).fill("EXPERT / EXPERT II (Agent #2 Checklist)"),
    ]);
    const tiers = [...MODULAR_SET_TIERS.values()];
    for (const tier of ["M-1", "M-2", "M-3", "M-4", "M-5"] as const) {
      expect(
        modular.filter((line) => line.goal.kind === "modular-tier-complete" && line.goal.tier === tier),
      ).toHaveLength(2);
      expect(tiers.filter((candidate) => candidate === tier).length).toBeGreaterThan(0);
    }
  });

  test("transcribes Realities #01-#06 with their choice and the saved-multiverse line", () => {
    const realities = achievementLinesOfBlock("realities");
    expect(realities.map((line) => [line.printedLine, line.reward, line.goal])).toEqual([
      [
        "#01 Send A Hero On Leave, or L-6 Drop",
        { kind: "loot-or-leave", lootTier: "L-6" },
        { kind: "reality-complete", reality: 1 },
      ],
      [
        "#02 Send A Hero On Leave, or L-6 Drop",
        { kind: "loot-or-leave", lootTier: "L-6" },
        { kind: "reality-complete", reality: 2 },
      ],
      [
        "#03 Send A Hero On Leave, or L-6 Drop",
        { kind: "loot-or-leave", lootTier: "L-6" },
        { kind: "reality-complete", reality: 3 },
      ],
      [
        "#04 Send A Hero On Leave, or L-7 Drop",
        { kind: "loot-or-leave", lootTier: "L-7" },
        { kind: "reality-complete", reality: 4 },
      ],
      [
        "#05 Send A Hero On Leave, or L-7 Drop",
        { kind: "loot-or-leave", lootTier: "L-7" },
        { kind: "reality-complete", reality: 5 },
      ],
      ["#06 THE MULTIVERSE IS SAVED! ...(Or is it?)", { kind: "saved" }, { kind: "reality-complete", reality: 6 }],
    ]);
  });

  test("the All encounter goals name real DZ groups, optional encounter included", () => {
    for (const line of ACHIEVEMENT_LINES) {
      if (line.goal.kind !== "encounter-all") continue;
      const group = ENCOUNTER_GROUPS[line.goal.group];
      expect(group.scenarioIds.length, line.id).toBeGreaterThan(0);
    }
    expect(ENCOUNTER_GROUPS[5].optionalScenarioIds).toEqual(["ronan-the-accuser"]);
    expect(achievementLineOf("standard-ii-all-dz-10-5")?.printedLine).toBe("Complete All DZ-10/5 Encounters");
    expect(achievementLineOf("not-a-printed-line")).toBeUndefined();
  });
});
