// @vitest-environment happy-dom
/**
 * The run log page (ticket 12): both sections, the caution edge that marks a settlement or an undo, the empty lines, the
 * loading and failed states, and one typed event for the way back.
 */
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, stopsOf, wordsOf } from "../../../../components/campaign/test-support.js";
import "../mc-endeavor-log-page.js";
import { ENDEAVOR_LOG_EVENT, type EndeavorLogEvent, type EndeavorLogPageModel } from "../mc-endeavor-log-page.types.js";

afterEach(() => document.body.replaceChildren());

const sorted = (el: Element): string[] => stopsOf(el).sort();

const model = (over: Partial<EndeavorLogPageModel> = {}): EndeavorLogPageModel => ({
  phone: false,
  topBar: {
    backLabel: "◂ Helicarrier",
    backName: "Helicarrier",
    title: "Run log",
    right: "8 Dec 2026",
    backGlyph: null,
  },
  runName: "Black Widow & Hulk · 2026-12-08",
  eventsHeading: "Events",
  events: [
    {
      key: "ev-2",
      number: "#2",
      at: "2026-12-10T11:00:00.000Z",
      time: "10 Dec, 12:00 PM",
      kind: "settle",
      kindLabel: "Settlement",
      agent: "Shared",
      result: "Settled: the Drop Zone was cleared.",
      prominent: true,
    },
    {
      key: "ev-1",
      number: "#1",
      at: "2026-12-10T10:00:00.000Z",
      time: "10 Dec, 11:00 AM",
      kind: "equip",
      kindLabel: "Equip",
      agent: "Agent 1",
      result: "Agent 1 equipped Emergency.",
      prominent: false,
    },
  ],
  eventsEmpty: null,
  rollsHeading: "Rolls",
  rolls: [
    {
      key: "roll-1",
      number: "#1",
      purpose: "Aspect Roll · Tier B",
      value: "3",
      result: "Leadership",
    },
  ],
  rollsEmpty: null,
  failed: null,
  loading: false,
  reading: "Reading the log.",
  ...over,
});

const heard = (el: Element, seen: EndeavorLogEvent[]): void => {
  el.addEventListener(ENDEAVOR_LOG_EVENT, (event) => seen.push((event as CustomEvent<EndeavorLogEvent>).detail));
};

describe("mc-endeavor-log-page", () => {
  it("shows the run, both sections, each event's kind and owner, and each roll's purpose", async () => {
    const el = await mount("mc-endeavor-log-page", { model: model() });
    const words = wordsOf(el);
    expect(words).toContain("Black Widow & Hulk · 2026-12-08");
    expect(words).toContain("Events");
    expect(words).toContain("Rolls");
    expect(words).toContain("#2");
    expect(words).toContain("Settlement");
    expect(words).toContain("Shared");
    expect(words).toContain("Agent 1");
    expect(words).toContain("Settled: the Drop Zone was cleared.");
    expect(words).toContain("Aspect Roll · Tier B");
    expect(words).toContain("Leadership");
    expect(findAll(el, ".event").map((event) => event.getAttribute("data-kind"))).toEqual(["settle", "equip"]);
  });

  it("marks a settlement and an undo as prominent, and nothing else", async () => {
    const el = await mount("mc-endeavor-log-page", { model: model() });
    expect(findAll(el, ".event").map((event) => event.getAttribute("data-prominent"))).toEqual(["true", "false"]);
  });

  it("shows the die each roll produced", async () => {
    const el = await mount("mc-endeavor-log-page", { model: model() });
    expect(findAll(el, ".roll").map((roll) => roll.getAttribute("aria-label"))).toEqual([
      "#1. Aspect Roll · Tier B: 3. Leadership",
    ]);
    expect(findAll(el, ".roll .die").map((die) => die.textContent?.trim())).toEqual(["3"]);
  });

  it("says each empty section in its own words", async () => {
    const el = await mount("mc-endeavor-log-page", {
      model: model({
        events: [],
        rolls: [],
        eventsEmpty: "This run has recorded no events yet.",
        rollsEmpty: "This run has drawn no dice yet.",
      }),
    });
    const words = wordsOf(el);
    expect(words).toContain("This run has recorded no events yet.");
    expect(words).toContain("This run has drawn no dice yet.");
    expect(findAll(el, ".event")).toHaveLength(0);
    expect(findAll(el, ".roll")).toHaveLength(0);
  });

  it("raises back from the bar, and only that", async () => {
    const el = await mount("mc-endeavor-log-page", { model: model() });
    expect(sorted(el)).toEqual(["back"]);
    const seen: EndeavorLogEvent[] = [];
    heard(el, seen);
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([{ type: "back" }]);
  });

  it("reads while loading, and says a run it could not read with the way back", async () => {
    const loading = await mount("mc-endeavor-log-page", {
      model: model({ events: [], rolls: [], loading: true, reading: "Reading the log." }),
    });
    expect(wordsOf(loading)).toContain("Reading the log.");
    document.body.replaceChildren();

    const failed = await mount("mc-endeavor-log-page", {
      model: model({
        events: [],
        rolls: [],
        failed: { message: "This run could not be found.", backLabel: "Back to the Helicarrier" },
      }),
    });
    expect(wordsOf(failed)).toContain("This run could not be found.");
    expect(sorted(failed)).toEqual(["back", "status-back"]);
    const seen: EndeavorLogEvent[] = [];
    heard(failed, seen);
    findAll(failed, "[data-stop='status-back']")[0]!.click();
    expect(seen).toEqual([{ type: "back" }]);
  });
});
