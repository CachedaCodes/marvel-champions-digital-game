// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, stopsOf, wordsOf } from "../../../../components/campaign/test-support.js";
import "../mc-endeavor-hub-page.js";
import { ENDEAVOR_HUB_EVENT, type EndeavorHubEvent, type EndeavorHubPageModel } from "../mc-endeavor-hub-page.types.js";

afterEach(() => document.body.replaceChildren());

const sorted = (el: Element): string[] => stopsOf(el).sort();

const model = (over: Partial<EndeavorHubPageModel> = {}): EndeavorHubPageModel => ({
  phone: false,
  topBar: { backLabel: "◂ Endeavor", backName: "Endeavor", title: "Endeavor", right: "8 Dec 2026", backGlyph: null },
  runName: "Black Widow & Hulk · 2026-12-08",
  agentsHeading: "Agents",
  agents: [
    {
      agent: "A1",
      title: "Agent 1",
      heroName: "Black Widow",
      cardId: "08001a",
      picture: null,
      aspect: "Aggression",
      deck: "40-card deck",
      xp: "XP 0",
    },
    {
      agent: "A2",
      title: "Agent 2",
      heroName: "Hulk",
      cardId: "10001a",
      picture: null,
      aspect: "Protection",
      deck: "40-card deck",
      xp: "XP 0",
    },
  ],
  deleteRun: { label: "Delete run" },
  confirmingDelete: false,
  ask: "Delete this run and both Agents? It can't be undone.",
  keepLabel: "Keep run",
  confirmDeleteLabel: "Delete run",
  error: null,
  failed: null,
  loading: false,
  reading: "Reading the run…",
  ...over,
});

describe("mc-endeavor-hub-page", () => {
  it("shows the run and both Agents (hero, Aspect, deck, XP), with Delete run", async () => {
    const el = await mount("mc-endeavor-hub-page", { model: model() });
    const words = wordsOf(el);
    expect(words).toContain("Black Widow & Hulk · 2026-12-08");
    expect(words).toContain("Black Widow");
    expect(words).toContain("Aggression");
    expect(words).toContain("Hulk");
    expect(words).toContain("Protection");
    expect(words).toContain("40-card deck");
    expect(words).toContain("XP 0");
    expect(sorted(el)).toEqual(["back", "delete-run"]);
  });

  it("asks before deleting the run: Keep run and Delete run in place of Delete run", async () => {
    const el = await mount("mc-endeavor-hub-page", { model: model({ confirmingDelete: true }) });
    expect(wordsOf(el)).toContain("Delete this run and both Agents? It can't be undone.");
    expect(sorted(el)).toEqual(["back", "confirm-delete", "keep-run"]);
  });

  it("raises one typed event for each press", async () => {
    const el = await mount("mc-endeavor-hub-page", { model: model({ confirmingDelete: true }) });
    const seen: EndeavorHubEvent[] = [];
    el.addEventListener(ENDEAVOR_HUB_EVENT, (event) => seen.push((event as CustomEvent<EndeavorHubEvent>).detail));
    findAll(el, "[data-stop='keep-run']")[0]!.click();
    findAll(el, "[data-stop='confirm-delete']")[0]!.click();
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([{ type: "keep-run" }, { type: "confirm-delete" }, { type: "back" }]);
  });

  it("says a run it could not read, with the way back to the shelf", async () => {
    const el = await mount("mc-endeavor-hub-page", {
      model: model({
        agents: [],
        runName: "",
        deleteRun: null,
        failed: { message: "This run could not be found.", backLabel: "Back to the shelf" },
      }),
    });
    expect(wordsOf(el)).toContain("This run could not be found.");
    expect(sorted(el)).toEqual(["back", "status-back"]);
    const seen: EndeavorHubEvent[] = [];
    el.addEventListener(ENDEAVOR_HUB_EVENT, (event) => seen.push((event as CustomEvent<EndeavorHubEvent>).detail));
    findAll(el, "[data-stop='status-back']")[0]!.click();
    expect(seen).toEqual([{ type: "back" }]);
  });
});
