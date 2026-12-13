// @vitest-environment happy-dom
/**
 * The run log's page model (ticket 12): the events newest first with their number, moment, kind, owner and stored result;
 * the rolls in draw order with their purpose in words; both sections' empty lines; and the readings a log never invents.
 */
import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import { suitUp, type EndeavorRun, type Roll, type RunEvent } from "@mc/endeavor";
import { campaignFrameOf } from "../../../view/campaign-frame.js";
import {
  logPageModelOf,
  logStateFor,
  loggedAtLabelOf,
  rollPurposeLabelOf,
  type EndeavorLogState,
} from "./page-model.js";

const BUILT = suitUp({
  agents: [
    { hero: cardId("08001a"), aspect: "aggression" },
    { hero: cardId("10001a"), aspect: "protection" },
  ],
  seed: 4242,
  now: "2026-12-08T12:00:00.000Z",
  id: "run-1",
  writeId: "write-1",
});
if (!BUILT.ok) throw new Error("the fixture run did not build");
const RUN: EndeavorRun = BUILT.run;

/** A run whose record already holds these events and rolls. The details are irrelevant here: only the line matters. */
function withLog(events: readonly RunEvent[], rolls: readonly Roll[] = []): EndeavorRun {
  return { ...RUN, history: events, shared: { ...RUN.shared, rolls } };
}

function event(n: number, at: string, kind: RunEvent["kind"], agent: RunEvent["agent"], result: string): RunEvent {
  return { n, at, kind, agent, result, detail: {} as never };
}

const state = (run: EndeavorRun | null = RUN): EndeavorLogState => ({ ...logStateFor(), run, loading: false });

const modelOf = (s: EndeavorLogState) =>
  logPageModelOf({ frame: campaignFrameOf({ width: 1440, height: 980 }), state: s, glyphs: { back: null } });

describe("loggedAtLabelOf", () => {
  it("reads a moment in the card language's own short form", () => {
    // The shape, not the hour: the machine's time zone decides which hour an ISO instant is shown as.
    expect(loggedAtLabelOf("2026-12-10T14:32:00.000Z", "en")).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{1,2}:\d{2}\s?[AP]M$/);
  });

  it("keeps text it cannot read as a date", () => {
    expect(loggedAtLabelOf("not a date", "en")).toBe("not a date");
  });
});

describe("rollPurposeLabelOf", () => {
  it("names each documented purpose, with its tier or drop", () => {
    expect(rollPurposeLabelOf("restock:aspect:B")).toBe("Aspect Roll · Tier B");
    expect(rollPurposeLabelOf("restock:offer:S")).toBe("Shop draw · Tier S");
    expect(rollPurposeLabelOf("learn-aspect:A")).toBe("Learned pack · Tier A");
    expect(rollPurposeLabelOf("research-and-development:bundle")).toBe("R&D bundle");
    expect(rollPurposeLabelOf("research-and-development:B")).toBe("R&D draw · Tier B");
    expect(rollPurposeLabelOf("influence:reveal:B")).toBe("Influence reveal · Tier B");
    expect(rollPurposeLabelOf("launch:seed:run-1/R-01/DZ-1/1")).toBe("Encounter seed");
    expect(rollPurposeLabelOf("loot:reward:run-1/R-01/DZ-1/1:2")).toBe("Loot reward · Drop 2");
    expect(rollPurposeLabelOf("loot:aspect:run-1/R-01/DZ-1/1:1")).toBe("Loot Aspect · Drop 1");
  });

  it("keeps an unknown purpose rather than inventing a name for it", () => {
    expect(rollPurposeLabelOf("mystery:draw")).toBe("mystery:draw");
    expect(rollPurposeLabelOf("restock:consumable:B")).toBe("restock:consumable:B");
    expect(rollPurposeLabelOf("influence:conceal:B")).toBe("influence:conceal:B");
  });
});

describe("the log page model", () => {
  it("lists events newest first, with number, kind, owner and the record's own result", () => {
    const run = withLog([
      event(1, "2026-12-10T10:00:00.000Z", "launch", "shared", "Launched Breakout in Reality 01, DZ-1."),
      event(2, "2026-12-10T11:00:00.000Z", "settle", "shared", "Settled: the Drop Zone was cleared."),
      event(3, "2026-12-10T11:30:00.000Z", "sell", "A1", "Agent 1 sold Haymaker for 50 XP."),
    ]);
    const model = modelOf(state(run));
    expect(model.events.map((line) => line.number)).toEqual(["#3", "#2", "#1"]);
    expect(model.events.map((line) => line.kind)).toEqual(["sell", "settle", "launch"]);
    expect(model.events[0]).toMatchObject({
      kindLabel: "Sale",
      agent: "Agent 1",
      result: "Agent 1 sold Haymaker for 50 XP.",
      prominent: false,
    });
    expect(model.events[1]).toMatchObject({ kindLabel: "Settlement", agent: "Shared", prominent: true });
    expect(model.events[2]!.time).not.toBe("");
  });

  it("names an R&D bundle event without making it prominent", () => {
    const run = withLog([
      event(
        1,
        "2026-12-10T10:00:00.000Z",
        "research-and-development",
        "A1",
        "Agent 1 bought an R&D bundle of Basic for 750 XP (rolled 1) and took 3 assets from the Supply.",
      ),
    ]);
    const line = modelOf(state(run)).events[0]!;
    expect(line).toMatchObject({ kindLabel: "R&D bundle", agent: "Agent 1", prominent: false });
  });

  it("words a Trade's three movements in the log's own kinds", () => {
    const run = withLog([
      event(1, "2026-12-13T10:00:00.000Z", "trade-asset", "A1", "Agent 1 traded Med Team to Agent 2."),
      event(2, "2026-12-13T10:05:00.000Z", "trade-xp", "A1", "Agent 1 traded 300 XP to Agent 2."),
      event(3, "2026-12-13T10:10:00.000Z", "swap-aspects", "shared", "The Agents swapped their learned Aspects."),
    ]);
    const model = modelOf(state(run));
    expect(model.events.map((line) => line.kindLabel)).toEqual(["Aspects swapped", "XP traded", "Asset traded"]);
    expect(model.events.map((line) => line.agent)).toEqual(["Shared", "Agent 1", "Agent 1"]);
  });

  it("names an achievement payment and marks it prominent", () => {
    const run = withLog([
      event(
        1,
        "2026-12-10T10:00:00.000Z",
        "achievement",
        "A1",
        "Agent 1 completed an achievement: Purchase your first asset from the Helicarrier vendor. L-3 Drop queued for the next Aftermath.",
      ),
    ]);
    const line = modelOf(state(run)).events[0]!;
    expect(line).toMatchObject({ kindLabel: "Achievement", agent: "Agent 1", prominent: true });
  });

  it("marks settlements and undos so they stand out without opening the Aftermath", () => {
    const run = withLog([
      event(1, "2026-12-10T10:00:00.000Z", "settle", "shared", "Settled."),
      event(2, "2026-12-10T10:05:00.000Z", "undo", "shared", "Undid the settlement."),
      event(3, "2026-12-10T10:06:00.000Z", "equip", "A2", "Agent 2 equipped Emergency."),
    ]);
    const model = modelOf(state(run));
    expect(model.events.map((line) => line.prominent)).toEqual([false, true, true]);
    expect(model.events.map((line) => line.kindLabel)).toEqual(["Equip", "Undo", "Settlement"]);
  });

  it("lists the rolls in draw order with their purpose in words and the number they produced", () => {
    const rolls: readonly Roll[] = [
      { n: 1, purpose: "restock:aspect:B", value: 3, result: "Leadership" },
      { n: 2, purpose: "restock:offer:B", value: 5, result: "Haymaker (Leadership B)" },
      { n: 3, purpose: "launch:seed:run-1/R-01/DZ-1/1", value: 9001, result: "Seed 9001" },
    ];
    const model = modelOf(state(withLog([], rolls)));
    expect(model.rolls.map((line) => line.number)).toEqual(["#1", "#2", "#3"]);
    expect(model.rolls.map((line) => line.purpose)).toEqual([
      "Aspect Roll · Tier B",
      "Shop draw · Tier B",
      "Encounter seed",
    ]);
    expect(model.rolls.map((line) => line.value)).toEqual(["3", "5", "9001"]);
    expect(model.rolls[1]!.result).toBe("Haymaker (Leadership B)");
  });

  it("says so on both sections when the run has done nothing yet", () => {
    const model = modelOf(state(withLog([], [])));
    expect(model.events).toEqual([]);
    expect(model.eventsEmpty).toBe("This run has recorded no events yet.");
    expect(model.rolls).toEqual([]);
    expect(model.rollsEmpty).toBe("This run has drawn no dice yet.");
  });

  it("shows each section's own lines when only that section is empty", () => {
    const onlyEvents = modelOf(state(withLog([event(1, "2026-12-10T10:00:00.000Z", "equip", "A1", "Equipped.")])));
    expect(onlyEvents.eventsEmpty).toBeNull();
    expect(onlyEvents.rollsEmpty).toBe("This run has drawn no dice yet.");
    const onlyRolls = modelOf(
      state(withLog([], [{ n: 1, purpose: "restock:aspect:B", value: 2, result: "Protection" }])),
    );
    expect(onlyRolls.eventsEmpty).toBe("This run has recorded no events yet.");
    expect(onlyRolls.rollsEmpty).toBeNull();
  });

  it("offers nothing but the run's name and the way back while there is no run", () => {
    const model = modelOf(state(null));
    expect(model.runName).toBe("");
    expect(model.events).toEqual([]);
    expect(model.rolls).toEqual([]);
    expect(model.eventsEmpty).toBeNull();
    expect(model.rollsEmpty).toBeNull();
    expect(model.failed).toBeNull();
  });

  it("says a run it could not read, with the way back to the Helicarrier", () => {
    const missing = modelOf({ run: null, loading: false, failure: "missing" });
    expect(missing.failed).toEqual({
      message: "This run could not be found.",
      backLabel: "Back to the Helicarrier",
    });
    const unreadable = modelOf({ run: null, loading: false, failure: "unreadable" });
    expect(unreadable.failed?.message).toBe("Could not read this run.");
  });

  it("marks the top bar with the run's own day", () => {
    const model = modelOf(state());
    expect(model.topBar.title).toBe("Run log");
    expect(model.topBar.right).toBe("Dec 8, 2026");
  });

  it("keeps text it cannot read as a date, and gives the row no datetime", () => {
    const run = withLog([event(1, "sometime", "equip", "A2", "Agent 2 equipped Emergency.")]);
    const line = modelOf(state(run)).events[0]!;
    expect(line.time).toBe("sometime");
    expect(line.at).toBeNull();
  });
});
