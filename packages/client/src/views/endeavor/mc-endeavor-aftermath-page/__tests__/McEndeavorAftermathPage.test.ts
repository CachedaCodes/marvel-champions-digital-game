// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, stopsOf, wordsOf } from "../../../../components/campaign/test-support.js";
import "../mc-endeavor-aftermath-page.js";
import {
  ENDEAVOR_AFTERMATH_EVENT,
  type EndeavorAftermathDropModel,
  type EndeavorAftermathEvent,
  type EndeavorAftermathPageModel,
} from "../mc-endeavor-aftermath-page.types.js";

afterEach(() => document.body.replaceChildren());

const aspectDrop = (over: Partial<EndeavorAftermathDropModel> = {}): EndeavorAftermathDropModel => ({
  n: 1,
  title: "Drop 1 · Agent 1 · L-6",
  reward: "Tier A Roll",
  sourceLabel: "Drop Zone row",
  state: "aspect",
  stateLabel: "Choose an Aspect",
  outcome: null,
  current: true,
  aspects: [
    { id: "basic", label: "Basic" },
    { id: "protection", label: "Protection" },
    { id: "leadership", label: "Leadership" },
    { id: "aggression", label: "Aggression" },
    { id: "justice", label: "Justice" },
  ],
  bucket: null,
  emptyChain: null,
  ...over,
});

const resolvedDrop = (n: number): EndeavorAftermathDropModel =>
  aspectDrop({
    n,
    title: `Drop ${n} · Agent 2 · L-1`,
    reward: "Nothing",
    state: "resolved",
    stateLabel: "Resolved",
    outcome: "Nothing",
    current: false,
    aspects: null,
  });

const model = (over: Partial<EndeavorAftermathPageModel> = {}): EndeavorAftermathPageModel => ({
  phone: false,
  topBar: {
    backLabel: "◂ Helicarrier",
    backName: "Aftermath",
    title: "Aftermath",
    right: "9 Dec 2026",
    backGlyph: null,
  },
  intro: "The Encounter is over.",
  encounterHeading: "Encounter",
  encounter: {
    name: "Breakout",
    line: "Reality 01 · DZ-1 · Attempt 1",
    difficulty: "Standard",
    seed: "Seed 12345",
    rolls: "Rolls 9-14",
    clearedLabel: "Drop Zone cleared",
    picture: { src: "/art/scenarios/breakout/villain.jpg" },
  },
  agentsHeading: "Agents",
  agents: [
    { agent: "A1", title: "Agent 1", xp: "0 XP → 250 XP (+250)" },
    { agent: "A2", title: "Agent 2", xp: "0 XP → 200 XP (+200)" },
  ],
  linesHeading: "Settlement lines",
  lines: [
    { source: "dz", label: "Drop Zone", agent: "Agent 1", description: "Drop Zone", amount: "+200 XP", cardId: null },
    {
      source: "loot",
      label: "Loot",
      agent: "Agent 1",
      description: "Med Team (Protection Tier C)",
      amount: "",
      cardId: "01080",
    },
  ],
  dropsHeading: "Loot Drops",
  drops: [aspectDrop(), resolvedDrop(2), resolvedDrop(3), resolvedDrop(4), resolvedDrop(5), resolvedDrop(6)],
  techHeading: "SHIELD Tech",
  tech: [],
  progress: "5 of 6 drops resolved",
  leave: { label: "Return to the Helicarrier", enabled: false, reason: "Resolve every drop first.", busy: false },
  error: null,
  failed: null,
  loading: false,
  reading: "Reading the settlement.",
  influenceHeading: "Influence",
  influence: [],
  leavesHeading: "On Leave",
  leaves: [],
  ...over,
});

describe("mc-endeavor-aftermath-page", () => {
  it("draws the encounter, the Agents, the lines and the drops", async () => {
    const el = await mount("mc-endeavor-aftermath-page", { model: model() });
    const words = wordsOf(el);
    expect(words).toContain("Breakout");
    expect(words).toContain("Reality 01 · DZ-1 · Attempt 1");
    expect(words).toContain("Seed 12345");
    expect(words).toContain("Rolls 9-14");
    expect(words).toContain("Drop Zone cleared");
    expect(words).toContain("0 XP → 250 XP (+250)");
    expect(words).toContain("Med Team (Protection Tier C)");
    expect(words).toContain("5 of 6 drops resolved");
    expect(words).toContain("Choose an Aspect");
    expect(findAll(el, "article.drop")).toHaveLength(6);
  });

  it("offers the five Aspects only on the drop waiting for its answer", async () => {
    const el = await mount("mc-endeavor-aftermath-page", { model: model() });
    const stops = stopsOf(el).sort();
    expect(stops.filter((stop) => stop.startsWith("aspect:"))).toEqual([
      "aspect:aggression",
      "aspect:basic",
      "aspect:justice",
      "aspect:leadership",
      "aspect:protection",
    ]);
    const seen: EndeavorAftermathEvent[] = [];
    el.addEventListener(ENDEAVOR_AFTERMATH_EVENT, (event) =>
      seen.push((event as CustomEvent<EndeavorAftermathEvent>).detail),
    );
    findAll(el, "[data-stop='aspect:justice']")[0]!.click();
    expect(seen).toEqual([{ type: "pick-aspect", aspect: "justice" }]);
  });

  it("offers the bucket's cards for a card drop and raises the chosen one", async () => {
    const bucketDrop = aspectDrop({
      n: 2,
      state: "card",
      stateLabel: "Choose a card",
      aspects: null,
      bucket: {
        heading: "Choose a card from Basic Tier B",
        cards: [
          { cardId: "01080", name: "Med Team", tierLabel: "Tier B", remaining: 2, picture: null },
          { cardId: "01081", name: "Helicarrier", tierLabel: "Tier B", remaining: 1, picture: null },
        ],
      },
    });
    const el = await mount("mc-endeavor-aftermath-page", {
      model: model({
        drops: [resolvedDrop(1), bucketDrop, resolvedDrop(3), resolvedDrop(4), resolvedDrop(5), resolvedDrop(6)],
      }),
    });
    expect(wordsOf(el)).toContain("Choose a card from Basic Tier B");
    expect(wordsOf(el)).toContain("Med Team");
    expect(findAll(el, ".bucket-tier").map((row) => row.textContent?.trim())).toEqual(["Tier B · ×2", "Tier B · ×1"]);
    const seen: EndeavorAftermathEvent[] = [];
    el.addEventListener(ENDEAVOR_AFTERMATH_EVENT, (event) =>
      seen.push((event as CustomEvent<EndeavorAftermathEvent>).detail),
    );
    findAll(el, "[data-stop='card:01080']")[0]!.click();
    expect(seen).toEqual([{ type: "take-card", cardId: "01080" }]);
  });

  it("holds the exit until every drop is resolved and says why", async () => {
    const el = await mount("mc-endeavor-aftermath-page", { model: model() });
    expect(findAll(el, "mc-button[data-stop='leave']")[0]!.hasAttribute("disabled")).toBe(true);
    expect(wordsOf(el)).toContain("Resolve every drop first.");
  });

  it("raises the one exit when it is enabled", async () => {
    const el = await mount("mc-endeavor-aftermath-page", {
      model: model({
        drops: Array.from({ length: 6 }, (_, index) => resolvedDrop(index + 1)),
        progress: "6 of 6 drops resolved",
        leave: { label: "Return to the Helicarrier", enabled: true, reason: null, busy: false },
      }),
    });
    const seen: EndeavorAftermathEvent[] = [];
    el.addEventListener(ENDEAVOR_AFTERMATH_EVENT, (event) =>
      seen.push((event as CustomEvent<EndeavorAftermathEvent>).detail),
    );
    findAll(el, "[data-stop='leave']")[0]!.click();
    expect(seen).toEqual([{ type: "leave" }]);
  });

  it("offers a hero On Leave or the Drop per Agent, and raises the typed choice for each press", async () => {
    const el = await mount("mc-endeavor-aftermath-page", {
      model: model({
        leaves: [
          {
            agent: "A1",
            title: "Agent 1",
            heading: "Reality 01 complete",
            dropLabel: "Take the L-6 Drop",
            heroes: [
              { cardId: "01001a", name: "Spider-Man", cell: "Reality 01 · Tier B", picture: null },
              { cardId: "01029a", name: "Iron Man", cell: "Reality 02 · Tier A", picture: null },
            ],
            chosen: null,
          },
          {
            agent: "A2",
            title: "Agent 2",
            heading: "Reality 01 complete",
            dropLabel: "Take the L-6 Drop",
            heroes: [],
            chosen: "L-6 Drop",
          },
        ],
      }),
    });
    const words = wordsOf(el);
    expect(words).toContain("On Leave");
    expect(words).toContain("Reality 01 complete");
    expect(words).toContain("Spider-Man");
    expect(words).toContain("Reality 02 · Tier A");
    expect(words).toContain("Take the L-6 Drop");
    expect(words).toContain("L-6 Drop");
    const seen: EndeavorAftermathEvent[] = [];
    el.addEventListener(ENDEAVOR_AFTERMATH_EVENT, (event) =>
      seen.push((event as CustomEvent<EndeavorAftermathEvent>).detail),
    );
    findAll(el, "[data-stop='leave-hero:A1:01029a']")[0]!.click();
    findAll(el, "[data-stop='leave-drop:A1']")[0]!.click();
    expect(seen).toEqual([
      { type: "leave-choice", agent: "A1", choice: { kind: "leave", cardId: "01029a" } },
      { type: "leave-choice", agent: "A1", choice: { kind: "drop" } },
    ]);
  });

  it("shows a run with nothing to settle and its way back", async () => {
    const el = await mount("mc-endeavor-aftermath-page", {
      model: model({
        drops: [],
        failed: { message: "This run has no settlement waiting.", backLabel: "Back to the Helicarrier" },
      }),
    });
    expect(findAll(el, "mc-campaign-status")).toHaveLength(1);
    expect(findAll(el, "article.drop")).toHaveLength(0);
  });
});
