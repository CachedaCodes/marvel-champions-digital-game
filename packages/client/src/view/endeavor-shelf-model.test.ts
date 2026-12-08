import { describe, expect, it } from "vitest";
import { runDateLabel, runHeroesOf, shelfRowOf } from "./endeavor-shelf-model.js";

describe("runHeroesOf", () => {
  it("takes the heroes off the generated name, keeping a hero's own ampersand-free text whole", () => {
    expect(runHeroesOf("Black Widow & Hulk · 2026-12-08")).toBe("Black Widow & Hulk");
    expect(runHeroesOf("a name with no date")).toBe("a name with no date");
  });
});

describe("runDateLabel", () => {
  it("formats the record's creation day in the card language", () => {
    // Noon UTC, so the day is the same in every timezone the test may run in.
    expect(runDateLabel("2026-12-08T12:00:00.000Z", "en")).toBe("Dec 8, 2026");
    expect(runDateLabel("2026-12-08T12:00:00.000Z", "es")).toContain("2026");
  });

  it("keeps text that is not a date as it is", () => {
    expect(runDateLabel("not a date", "en")).toBe("not a date");
  });
});

describe("shelfRowOf", () => {
  it("words one run's row and marks it while the shelf is asking to delete it", () => {
    const summary = { id: "r1", name: "Black Widow & Hulk · 2026-12-08", createdAt: "2026-12-08T12:00:00.000Z" };
    expect(shelfRowOf(summary, false)).toMatchObject({
      id: "r1",
      title: "Black Widow & Hulk",
      detail: "Dec 8, 2026",
      fullName: summary.name,
      confirming: false,
    });
    expect(shelfRowOf(summary, true).confirming).toBe(true);
  });
});
