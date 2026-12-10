// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, stopsOf, wordsOf } from "../../../../components/campaign/test-support.js";
import "../mc-endeavor-shelf-page.js";
import {
  ENDEAVOR_SHELF_EVENT,
  type EndeavorShelfEvent,
  type EndeavorShelfPageModel,
} from "../mc-endeavor-shelf-page.types.js";
import type { EndeavorShelfRowModel } from "../../../../view/endeavor-shelf-model.js";

afterEach(() => document.body.replaceChildren());

const sorted = (el: Element): string[] => stopsOf(el).sort();

const row = (over: Partial<EndeavorShelfRowModel> = {}): EndeavorShelfRowModel => ({
  id: "r1",
  title: "Black Widow & Hulk",
  detail: "8 Dec 2026",
  fullName: "Black Widow & Hulk · 2026-12-08",
  confirming: false,
  openLabel: "Open",
  deleteLabel: "Delete",
  ask: "Delete this run? It can't be undone.",
  keepLabel: "Keep run",
  confirmDeleteLabel: "Delete run",
  ...over,
});

const model = (over: Partial<EndeavorShelfPageModel> = {}): EndeavorShelfPageModel => ({
  phone: false,
  topBar: { backLabel: "◂ Title", backName: "Title", title: "Endeavor", right: "1 run", backGlyph: null },
  note: "Endeavor is a fan-made mode: its runs are separate from the box campaigns.",
  empty: null,
  rows: [row()],
  art: { src: "/art/wallpaper.webp" },
  newRun: { label: "New run", glyph: null },
  error: null,
  failed: null,
  loading: false,
  reading: "Reading your runs…",
  ...over,
});

describe("mc-endeavor-shelf-page", () => {
  it("draws every run with its heroes, date and Open / Delete, and New run in the action bar", async () => {
    const el = await mount("mc-endeavor-shelf-page", { model: model() });
    expect(wordsOf(el)).toContain("Black Widow & Hulk");
    expect(wordsOf(el)).toContain("8 Dec 2026");
    expect(sorted(el)).toEqual(["back", "delete:r1", "new-run", "open:r1"]);
    expect(findAll(el, "mc-empty-state")).toHaveLength(0);
  });

  it("asks before deleting a run: the row shows its question and Keep run / Delete run in place of Open / Delete", async () => {
    const el = await mount("mc-endeavor-shelf-page", { model: model({ rows: [row({ confirming: true })] }) });
    expect(wordsOf(el)).toContain("Delete this run? It can't be undone.");
    expect(sorted(el)).toEqual(["back", "confirm-delete:r1", "keep:r1", "new-run"]);
  });

  it("raises one typed event for each press", async () => {
    const el = await mount("mc-endeavor-shelf-page", { model: model() });
    const seen: EndeavorShelfEvent[] = [];
    el.addEventListener(ENDEAVOR_SHELF_EVENT, (event) => seen.push((event as CustomEvent<EndeavorShelfEvent>).detail));
    findAll(el, "[data-stop='open:r1']")[0]!.click();
    findAll(el, "[data-stop='delete:r1']")[0]!.click();
    findAll(el, "[data-stop='new-run']")[0]!.click();
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([
      { type: "open", id: "r1" },
      { type: "delete", id: "r1" },
      { type: "new-run" },
      { type: "back" },
    ]);
  });

  it("says there are no runs yet, with the New run action still there", async () => {
    const el = await mount("mc-endeavor-shelf-page", {
      model: model({
        rows: [],
        empty: { message: "No Endeavor runs yet", detail: "Suit up two Agents to start one. It will appear here." },
      }),
    });
    expect(findAll(el, "mc-empty-state")).toHaveLength(1);
    expect(wordsOf(el)).toContain("No Endeavor runs yet");
    expect(sorted(el)).toEqual(["back", "new-run"]);
  });

  it("says a shelf that could not be read, with Try again and no New run action", async () => {
    const el = await mount("mc-endeavor-shelf-page", {
      model: model({ rows: [], failed: { message: "Could not read your Endeavor runs.", retryLabel: "Try again" } }),
    });
    const seen: EndeavorShelfEvent[] = [];
    el.addEventListener(ENDEAVOR_SHELF_EVENT, (event) => seen.push((event as CustomEvent<EndeavorShelfEvent>).detail));
    expect(wordsOf(el)).toContain("Could not read your Endeavor runs.");
    expect(sorted(el)).toEqual(["back", "retry"]);
    findAll(el, "[data-stop='retry']")[0]!.click();
    expect(seen).toEqual([{ type: "retry" }]);
  });

  it("says a delete that failed, in an alert over the list", async () => {
    const el = await mount("mc-endeavor-shelf-page", {
      model: model({ error: "Could not delete this run. Try again." }),
    });
    expect(findAll(el, "p.error[role='alert']")).toHaveLength(1);
    expect(wordsOf(el)).toContain("Could not delete this run. Try again.");
  });
});
