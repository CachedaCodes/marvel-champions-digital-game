import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import { suitUp } from "./suitUp.js";

const NOW = "2026-12-08T10:00:00.000Z";

const attempt = (first: [string, "aggression" | "protection"], second: [string, "aggression" | "protection"]) =>
  suitUp({
    agents: [
      { hero: cardId(first[0]), aspect: first[1] },
      { hero: cardId(second[0]), aspect: second[1] },
    ],
    seed: 1,
    now: NOW,
  });

describe("Suit-Up refusals", () => {
  test("refuses the same hero twice", () => {
    const result = attempt(["08001a", "aggression"], ["08001a", "protection"]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.problems.join(" ")).toMatch(/different heroes/);
  });

  test("refuses the same starting Aspect twice", () => {
    const result = attempt(["08001a", "aggression"], ["10001a", "aggression"]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.problems.join(" ")).toMatch(/different starting Aspects/);
  });

  test("refuses a hero above Tier C, naming its tier", () => {
    const result = attempt(["08001a", "aggression"], ["20001a", "protection"]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.problems.join(" ")).toMatch(/Venom is Tier S/);
  });

  test("refuses an Aspect that is not one of the two starting Aspects", () => {
    const result = attempt(["08001a", "aggression"], ["10001a", "justice" as "protection"]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.problems.join(" ")).toMatch(/not a starting Aspect/);
  });

  test("refuses a hero the table does not tier", () => {
    const result = attempt(["08001a", "aggression"], ["27010a", "protection"]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.problems.join(" ")).toMatch(/no Hero Tier/);
  });
});
