// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, stopsOf, wordsOf } from "../../../../components/campaign/test-support.js";
import "../mc-endeavor-clearance-page.js";
import {
  ENDEAVOR_CLEARANCE_EVENT,
  type EndeavorClearanceEvent,
  type EndeavorClearancePageModel,
} from "../mc-endeavor-clearance-page.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<EndeavorClearancePageModel> = {}): EndeavorClearancePageModel => ({
  phone: false,
  topBar: {
    backLabel: "◂ Endeavor",
    backName: "Clearance tracks",
    title: "Clearance tracks",
    right: "13 Dec 2026",
    backGlyph: null,
  },
  intro: "One shared document: four Specializations, ten ranks.",
  agentsHeading: "Agent",
  agents: [
    { agent: "A1", title: "Agent 1", selected: true },
    { agent: "A2", title: "Agent 2", selected: false },
  ],
  standingHeading: "Standing",
  standing: "Agent 1 follows the Commander specialization, highest rank claimed 02.",
  lmdHeading: "Life Model Decoy",
  lmd: "Agent 1 has no Life Model Decoy access.",
  columnsHeading: "The shared document",
  columns: [
    {
      specialization: "commander",
      title: "Commander",
      subtitle: "Leadership column",
      current: true,
      status: "Following this specialization",
      follow: null,
      ranks: [
        {
          rank: 1,
          rankLabel: "Rank 01",
          costLabel: "Start",
          rewardLabel: "Start",
          cardId: null,
          picture: null,
          status: null,
          claim: null,
        },
        {
          rank: 2,
          rankLabel: "Rank 02",
          costLabel: "250 XP",
          rewardLabel: "Get Ready",
          cardId: "01069",
          picture: { src: "/card-art/core/01069.png" },
          status: null,
          claim: { label: "Claim rank 02 · 250 XP", enabled: true, reason: null },
        },
        {
          rank: 5,
          rankLabel: "Rank 05",
          costLabel: "1,000 XP",
          rewardLabel: "Life Model Decoy access",
          cardId: null,
          picture: null,
          status: null,
          claim: null,
        },
        {
          rank: 9,
          rankLabel: "Rank 09",
          costLabel: "10,000 XP",
          rewardLabel: "+1 Mastery Unit",
          cardId: null,
          picture: null,
          status: "Claimed by Agent 2",
          claim: null,
        },
      ],
    },
    {
      specialization: "cavalry",
      title: "Cavalry",
      subtitle: "Protection column",
      current: false,
      status: null,
      follow: { label: "Follow Cavalry", enabled: true, reason: null },
      ranks: [],
    },
  ],
  dialog: null,
  error: null,
  failed: null,
  loading: false,
  reading: "Reading the Clearance document.",
  ...over,
});

describe("mc-endeavor-clearance-page", () => {
  it("draws the Agent tabs, the standing, the LMD line and the columns with their ranks", async () => {
    const el = await mount("mc-endeavor-clearance-page", { model: model() });
    const stops = stopsOf(el);
    expect(stops).toContain("select-agent:A1");
    expect(stops).toContain("select-agent:A2");
    expect(stops).toContain("follow:cavalry");
    expect(stops).toContain("claim:commander:2");
    const words = wordsOf(el);
    expect(words).toContain("Commander");
    expect(words).toContain("Get Ready");
    expect(words).toContain("Life Model Decoy access");
    expect(words).toContain("+1 Mastery Unit");
    expect(words).toContain("Claimed by Agent 2");
    expect(findAll(el, ".rank")).toHaveLength(4);
    // The card face carries its id, so a mouse over it opens the card hover.
    expect(findAll(el, "mc-picture-tile").map((tile) => tile.getAttribute("card-id"))).toEqual(["01069"]);
  });

  it("says the Agent tab, the Follow, the Claim and the back press as typed events", async () => {
    const el = await mount("mc-endeavor-clearance-page", { model: model() });
    const seen: EndeavorClearanceEvent[] = [];
    el.addEventListener(ENDEAVOR_CLEARANCE_EVENT, (event) =>
      seen.push((event as CustomEvent<EndeavorClearanceEvent>).detail),
    );
    findAll(el, "[data-stop='select-agent:A2']")[0]!.click();
    findAll(el, "[data-stop='follow:cavalry']")[0]!.click();
    findAll(el, "[data-stop='claim:commander:2']")[0]!.click();
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([
      { type: "select-agent", agent: "A2" },
      { type: "follow", specialization: "cavalry" },
      { type: "claim", specialization: "commander", rank: 2 },
      { type: "back" },
    ]);
  });

  it("draws the claim question and reports its two answers", async () => {
    const el = await mount("mc-endeavor-clearance-page", {
      model: model({
        dialog: {
          heading: "Claim this rank?",
          body: "Agent 1 spends 250 XP to claim Commander rank 02: Get Ready.",
          keepLabel: "Keep",
          confirmLabel: "Claim it",
        },
      }),
    });
    expect(wordsOf(el)).toContain("Agent 1 spends 250 XP to claim Commander rank 02: Get Ready.");
    const seen: EndeavorClearanceEvent[] = [];
    el.addEventListener(ENDEAVOR_CLEARANCE_EVENT, (event) =>
      seen.push((event as CustomEvent<EndeavorClearanceEvent>).detail),
    );
    findAll(el, "[data-stop='confirm-claim']")[0]!.click();
    findAll(el, "[data-stop='keep-claim']")[0]!.click();
    expect(seen).toEqual([{ type: "confirm-claim" }, { type: "keep-claim" }]);
  });
});
