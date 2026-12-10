// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, stopsOf, wordsOf } from "../../../../components/campaign/test-support.js";
import "../mc-endeavor-hero-page.js";
import {
  ENDEAVOR_HERO_EVENT,
  type EndeavorHeroEvent,
  type EndeavorHeroPageModel,
} from "../mc-endeavor-hero-page.types.js";

afterEach(() => document.body.replaceChildren());

const cells = [
  {
    tier: "C",
    tierLabel: "Tier C",
    boxes: [true, false, false],
    recruit: "Black Widow",
    picture: { src: "/art/heroes/08001a/hero.png" },
    target: "Next: Tier B",
  },
  {
    tier: "B",
    tierLabel: "Tier B",
    boxes: [false, false, false],
    recruit: null,
    picture: null,
    target: "Next: Tier A",
  },
  {
    tier: "A",
    tierLabel: "Tier A",
    boxes: [false, false, false],
    recruit: null,
    picture: null,
    target: "Next: Tier S",
  },
  {
    tier: "S",
    tierLabel: "Tier S",
    boxes: [false, false, false],
    recruit: null,
    picture: null,
    target: "No next cell",
  },
] as const;

const model = (over: Partial<EndeavorHeroPageModel> = {}): EndeavorHeroPageModel => ({
  phone: false,
  topBar: {
    backLabel: "◂ Endeavor",
    backName: "H.E.R.O. document",
    title: "H.E.R.O. document",
    right: "9 Dec 2026",
    backGlyph: null,
  },
  intro: "The H.E.R.O. document fills one box per won Drop Zone.",
  agentsHeading: "Agent",
  agents: [
    { agent: "A1", title: "Agent 1", selected: true },
    { agent: "A2", title: "Agent 2", selected: false },
  ],
  progressHeading: "Next step",
  progress: "Reality 01 · Tier C: win Drop Zones to fill its three boxes.",
  matrixHeading: "Documents",
  realities: [{ reality: 1, label: "Reality 01 · Earth-616", cells: [...cells] }],
  candidatesHeading: "Shared Candidate Pool",
  candidates: [
    { cardId: "01001a", name: "Spider-Man", tierLabel: "Tier B", revealedBy: "Revealed by Agent 1", picture: null },
  ],
  candidatesEmpty: "No hero has been revealed yet.",
  recruit: { label: "Recruit a hero", enabled: true, reason: null },
  dialog: null,
  error: null,
  failed: null,
  loading: false,
  reading: "Reading the H.E.R.O. document.",
  ...over,
});

describe("mc-endeavor-hero-page", () => {
  it("draws the Agent tabs, the next step, the matrix and the Candidate Pool", async () => {
    const el = await mount("mc-endeavor-hero-page", { model: model() });
    const stops = stopsOf(el);
    expect(stops).toContain("select-agent:A1");
    expect(stops).toContain("select-agent:A2");
    expect(stops).toContain("open-recruit");
    const words = wordsOf(el);
    expect(words).toContain("Reality 01 · Earth-616");
    expect(words).toContain("Black Widow");
    expect(words).toContain("Spider-Man");
    expect(words).toContain("Revealed by Agent 1");
    expect(words).toContain("Tier C");
    expect(findAll(el, ".cell")).toHaveLength(4);
    expect(findAll(el, ".box.marked")).toHaveLength(1);
  });

  it("says the Agent tab, the recruit action and the back press as typed events", async () => {
    const el = await mount("mc-endeavor-hero-page", { model: model() });
    const seen: EndeavorHeroEvent[] = [];
    el.addEventListener(ENDEAVOR_HERO_EVENT, (event) => seen.push((event as CustomEvent<EndeavorHeroEvent>).detail));
    findAll(el, "[data-stop='select-agent:A2']")[0]!.click();
    findAll(el, "[data-stop='open-recruit']")[0]!.click();
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([{ type: "select-agent", agent: "A2" }, { type: "open-recruit" }, { type: "back" }]);
  });

  it("draws the recruit dialog with its eligible candidates and reports the press", async () => {
    const el = await mount("mc-endeavor-hero-page", {
      model: model({
        dialog: {
          heading: "Recruit a hero",
          intro: "Pick a hero from the pool for the next Tier B cell.",
          closeLabel: "Cancel",
          candidates: [
            {
              cardId: "01001a",
              name: "Spider-Man",
              tierLabel: "Tier B",
              revealedBy: "Revealed by Agent 1",
              picture: null,
            },
            { cardId: "16001a", name: "Groot", tierLabel: "Tier B", revealedBy: "Revealed by Agent 2", picture: null },
          ],
        },
      }),
    });
    expect(stopsOf(el)).toContain("candidate:01001a");
    const seen: EndeavorHeroEvent[] = [];
    el.addEventListener(ENDEAVOR_HERO_EVENT, (event) => seen.push((event as CustomEvent<EndeavorHeroEvent>).detail));
    findAll(el, "[data-stop='candidate:01001a']")[0]!.click();
    findAll(el, "[data-stop='close-recruit']")[0]!.click();
    expect(seen).toEqual([{ type: "recruit", cardId: "01001a" }, { type: "close-recruit" }]);
  });
});
