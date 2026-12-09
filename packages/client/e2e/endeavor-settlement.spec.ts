import { expect, test } from "@playwright/test";
import { clickText, settle, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, routeStops, screens, trackErrors, waitForScene } from "./wave6-helpers-a.js";
import { dealToFirstTurn, findVisibleText } from "./wave6-helpers-b.js";

/**
 * Ticket 06's one browser journey: a two-Agent Endeavor run, restocked, launched into DZ-1, won by hand, settled through
 * its Aftermath (whatever the run rolled), back on the Helicarrier with the new XP, and still there after a reload.
 *
 * The run's seed is random per run, so the journey never assumes a reward: it answers every Aspect a rolled 6 asks for,
 * takes the first card of every bucket, and lets an empty chain pay its compensation. What it does assume is a victory in
 * DZ-1: 200 XP to each Agent, which no draw can change.
 */

/** The first stop whose key starts with `prefix`, or null. */
const stopWithPrefix = async (page: Parameters<typeof routeStops>[0], scene: string, prefix: string) => {
  const keys = ((await routeStops(page, scene))?.stops ?? []).map((stop) => stop.key);
  return keys.find((key) => key.startsWith(prefix)) ?? null;
};

/** Scrolls the H.E.R.O. page to its Candidate Pool, which sits under the six-Reality matrix. */
const scrollHeroToBottom = (page: Parameters<typeof routeStops>[0]): Promise<void> =>
  page.evaluate(() => {
    const host = document.querySelector("mc-endeavor-hero-page") as (Element & { shadowRoot?: ShadowRoot }) | null;
    host?.shadowRoot?.querySelector<HTMLElement>(".body")?.scrollTo({ top: 99999 });
  });

test("a won Endeavor Encounter settles once and its visible state survives a reload", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "one form factor is enough for the settlement hand-off");
  test.setTimeout(300_000);
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  // Manual adjust is off until the player turns it on in Settings; the journey uses it to end the game.
  await page.addInitScript(() => localStorage.setItem("mc-settings", JSON.stringify({ allowManualAdjust: true })));
  await page.goto("/");

  // Title → Endeavor → New run → Suit-Up: Black Widow (Aggression) and Hulk (Protection).
  await clickText(page, "Endeavor", { sceneKey: "Title" });
  await waitForScene(page, "EndeavorShelf");
  await clickStop(page, "new-run", "EndeavorShelf");
  await waitForScene(page, "EndeavorSuitUp");
  await clickStop(page, "hero:A1:08001a", "EndeavorSuitUp");
  await clickStop(page, "aspect:A1:aggression", "EndeavorSuitUp");
  await clickStop(page, "hero:A2:10001a", "EndeavorSuitUp");
  await clickStop(page, "aspect:A2:protection", "EndeavorSuitUp");
  await clickStop(page, "create", "EndeavorSuitUp");
  await waitForScene(page, "EndeavorHub");

  // Restock the Helicarrier (one D6 per space) and launch Reality 01's DZ-1.
  await clickStop(page, "restock", "EndeavorHub");
  await clickStop(page, "confirm-restock", "EndeavorHub");
  await clickStop(page, "map", "EndeavorHub");
  await waitForScene(page, "EndeavorMap");
  await clickStop(page, "dz:1:1", "EndeavorMap");
  await clickStop(page, "launch", "EndeavorMap");
  await dealToFirstTurn(page);

  // Win by hand, the way manual-adjust-game-over.spec.ts does.
  for (let attempt = 0; attempt < 10 && !(await screens(page)).includes("PauseOverlay"); attempt++) {
    await clickText(page, "MENU", { sceneKey: "Board" }).catch(() => undefined);
    await page.waitForTimeout(1200);
  }
  await waitForScene(page, "PauseOverlay");
  await clickStop(page, "manual-adjust", "PauseOverlay");
  await waitForScene(page, "ManualAdjustOverlay");
  const outcomeOf = () =>
    page.evaluate(async () => {
      const mod = await import("/src/session.ts");
      const state = (
        mod as unknown as { appSession: () => { store: { state: { game?: { outcome?: unknown } } } } }
      ).appSession().store.state;
      return state.game?.outcome ?? null;
    });
  const villainId = () =>
    page.evaluate(async () => {
      const mod = await import("/src/session.ts");
      const state = (
        mod as unknown as { appSession: () => { store: { state: { game?: { activeVillainId?: string } } } } }
      ).appSession().store.state;
      return state.game?.activeVillainId ?? null;
    });
  for (let press = 0; press < 120 && (await outcomeOf()) === null; press++) {
    if ((await screens(page)).includes("EndTurnConfirmOverlay")) {
      await clickStop(page, "ok", "EndTurnConfirmOverlay");
      await settle(page, { quietMs: 200, maxMs: 1500 });
      continue;
    }
    const keys = ((await routeStops(page, "ManualAdjustOverlay"))?.stops ?? []).map((stop) => stop.key);
    if (!keys.some((key) => key.startsWith("choice:"))) {
      await clickStop(page, `target:${await villainId()}`, "ManualAdjustOverlay");
      await settle(page, { quietMs: 200, maxMs: 1500 });
      continue;
    }
    await clickStop(page, "choice:0", "ManualAdjustOverlay");
    await settle(page, { quietMs: 150, maxMs: 1500 });
  }
  expect(await outcomeOf(), "the adjustments defeated the villain").not.toBeNull();
  await waitForScene(page, "GameOver", 30_000);

  // Game over → Continue: the settlement draft is worked out and stored, and its Aftermath opens. The victory's cleared
  // chip is read here, before the drop loop scrolls the encounter facts out of the page's viewport.
  await clickText(page, "Continue the Endeavor", { sceneKey: "GameOver" });
  await waitForScene(page, "EndeavorAftermath", 30_000);
  expect(await findVisibleText(page, "Drop Zone cleared", "EndeavorAftermath")).not.toHaveLength(0);

  // Resolve whatever the run rolled: name a 6's Aspect, take the first card of an open bucket, and let the screen pay any
  // empty chain. The exit stops appearing once every drop is resolved.
  for (let round = 0; round < 30; round++) {
    const aspect = await stopWithPrefix(page, "EndeavorAftermath", "aspect:");
    if (aspect) {
      await clickStop(page, aspect, "EndeavorAftermath");
      await settle(page, { quietMs: 200, maxMs: 3000 });
      continue;
    }
    const card = await stopWithPrefix(page, "EndeavorAftermath", "card:");
    if (card) {
      await clickStop(page, card, "EndeavorAftermath");
      await settle(page, { quietMs: 200, maxMs: 3000 });
      continue;
    }
    break;
  }
  // The exit is open only once nothing is left to answer, and the screen says the Drop Zone is cleared.
  await waitFor(
    async () =>
      (await findVisibleText(page, "Resolve every drop first.", "EndeavorAftermath")).length === 0 ? true : null,
    "every drop resolved and the exit open",
    15_000,
  );
  await clickStop(page, "leave", "EndeavorAftermath");
  await waitForScene(page, "EndeavorHub", 30_000);

  // A win owes the Helicarrier its debrief: the shop stays hidden until the reset is performed, and the map is gone.
  await clickStop(page, "debrief-restock", "EndeavorHub");
  await settle(page);

  // DZ-1 awards 200 XP to each Agent whatever the drops rolled, so "XP 0" is gone from both.
  await waitFor(
    async () => ((await findVisibleText(page, "XP ", "EndeavorHub")).length >= 2 ? true : null),
    "the XP",
    15_000,
  );
  const xpLines = (await findVisibleText(page, "XP ", "EndeavorHub")).map((match) => match.text);
  expect(xpLines.filter((line) => /XP 0(?!\d)/.test(line))).toEqual([]);
  // The shop is back: the settlement banner and the debrief are gone.
  expect(await findVisibleText(page, "Helicarrier shop", "EndeavorHub")).not.toHaveLength(0);

  // The DZ-1 win also filled R-01/Tier C and revealed one Tier-B hero per Agent. Open the H.E.R.O. document and see the
  // starting hero, the two candidates and their provenance (the same box is marked in both Agents' documents).
  await clickStop(page, "hero", "EndeavorHub");
  await waitForScene(page, "EndeavorHero", 30_000);
  expect(await findVisibleText(page, "Shared Candidate Pool", "EndeavorHero")).not.toHaveLength(0);
  expect(await findVisibleText(page, "Black Widow", "EndeavorHero")).not.toHaveLength(0);
  // The Candidate Pool sits under the 6 × 4 matrix: scroll the page to it before reading its cards.
  await scrollHeroToBottom(page);
  expect(await findVisibleText(page, "Revealed by Agent 1", "EndeavorHero")).not.toHaveLength(0);
  expect(await findVisibleText(page, "Revealed by Agent 2", "EndeavorHero")).not.toHaveLength(0);

  // Reload: a bare /endeavor/hub is not cold-loadable, so the way back is Title → Endeavor → the stored run.
  await page.reload();
  await waitForScene(page, "Title", 30_000);
  await clickText(page, "Endeavor", { sceneKey: "Title" });
  await waitForScene(page, "EndeavorShelf");
  const open = await stopWithPrefix(page, "EndeavorShelf", "open:");
  expect(open, "the settled run is on the shelf").not.toBeNull();
  await clickStop(page, open!, "EndeavorShelf");
  await waitForScene(page, "EndeavorHub");
  await waitFor(
    async () => ((await findVisibleText(page, "XP ", "EndeavorHub")).length >= 2 ? true : null),
    "the XP",
    15_000,
  );
  const afterReload = (await findVisibleText(page, "XP ", "EndeavorHub")).map((match) => match.text);
  expect(afterReload.filter((line) => /XP 0(?!\d)/.test(line))).toEqual([]);
  expect(await findVisibleText(page, "Helicarrier shop", "EndeavorHub")).not.toHaveLength(0);
  // The H.E.R.O. document survived the reload too.
  await clickStop(page, "hero", "EndeavorHub");
  await waitForScene(page, "EndeavorHero", 30_000);
  await scrollHeroToBottom(page);
  expect(await findVisibleText(page, "Revealed by Agent 1", "EndeavorHero")).not.toHaveLength(0);
  expect(await findVisibleText(page, "Revealed by Agent 2", "EndeavorHero")).not.toHaveLength(0);

  // The stored run tells the same story: one settlement, and neither the draft nor the attempt is left behind.
  const stored = await page.evaluate(async () => {
    const mod = await import("/src/endeavor/endeavor-service.ts");
    const service = mod.endeavorService();
    const [summary] = await service.listRuns();
    if (!summary) return null;
    const run = await service.loadRun(summary.id);
    if (!run) return null;
    const settlements = run.history.filter((event: { kind: string }) => event.kind === "settle");
    const detail = settlements[0]?.detail as { cards?: Record<string, unknown[]> } | undefined;
    const settledCards = detail?.cards
      ? Object.values(detail.cards).reduce((count, list) => count + list.length, 0)
      : 0;
    return {
      pendingSettlement: run.pendingSettlement !== null,
      activeAttempt: run.activeAttempt !== null,
      settlements: settlements.length,
      generalAssets: run.agents.reduce((count, agent) => count + agent.generalAssets.length, 0),
      settledCards,
      candidates: run.shared.candidates.length,
      startingHeroes: run.agents.map((agent: { heroDocument: Record<string, { C: { recruit: string } }> }) =>
        String(agent.heroDocument["1"].C.recruit),
      ),
    };
  });
  expect(stored).toMatchObject({ pendingSettlement: false, activeAttempt: false, settlements: 1, candidates: 2 });
  expect(stored?.startingHeroes).toEqual(["08001a", "10001a"]);
  // Every Asset the settlement awarded is in General Assets after the reload: nothing was lost on the way to storage.
  expect(stored?.generalAssets).toBe(stored?.settledCards);

  expect(errors).toEqual([]);
});
