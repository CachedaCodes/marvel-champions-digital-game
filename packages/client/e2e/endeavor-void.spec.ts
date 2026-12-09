import { expect, test } from "@playwright/test";
import { clickText, settle, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, routeStops, screens, trackErrors, waitForScene } from "./wave6-helpers-a.js";
import { dealToFirstTurn, findVisibleText } from "./wave6-helpers-b.js";

/**
 * Ticket 07's browser journey: a conceded Endeavor Encounter is released as a **void**. No XP, no Loot and no Tech card
 * are paid, the attempt leaves the run, and the hub comes back with the shop where it was. The loss row and the Tech
 * choice are a decision-heavy path pinned headlessly (`settlement-lifecycle.test.ts`); a concession is deterministic, so
 * it can be driven end to end whatever the run's seed.
 */

/** The first stop whose key starts with `prefix`, or null. */
const stopWithPrefix = async (page: Parameters<typeof routeStops>[0], scene: string, prefix: string) => {
  const keys = ((await routeStops(page, scene))?.stops ?? []).map((stop) => stop.key);
  return keys.find((key) => key.startsWith(prefix)) ?? null;
};

test("a conceded Endeavor Encounter is voided and releases the attempt", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "one form factor is enough for the void hand-off");
  test.setTimeout(300_000);
  const errors = trackErrors(page);
  await installWave6Helpers(page);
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

  await clickStop(page, "restock", "EndeavorHub");
  await clickStop(page, "confirm-restock", "EndeavorHub");
  await clickStop(page, "map", "EndeavorHub");
  await waitForScene(page, "EndeavorMap");
  await clickStop(page, "dz:1:1", "EndeavorMap");
  await clickStop(page, "launch", "EndeavorMap");
  await dealToFirstTurn(page);

  // The run as the Encounter left it: a void must change neither XP nor the roll log (the restock and the launch's seed
  // are real draws and stay; the settlement adds none).
  const beforeConcede = await page.evaluate(async () => {
    const mod = await import("/src/endeavor/endeavor-service.ts");
    const [summary] = await mod.endeavorService().listRuns();
    const run = summary ? await mod.endeavorService().loadRun(summary.id) : null;
    return run ? { xp: run.agents.map((agent) => agent.xp), rolls: run.shared.rolls.length } : null;
  });
  expect(beforeConcede, "the launched run is stored").not.toBeNull();

  // Concede from the Pause menu, the way the campaign journeys do.
  for (let attempt = 0; attempt < 10 && !(await screens(page)).includes("PauseOverlay"); attempt++) {
    await clickText(page, "MENU", { sceneKey: "Board" }).catch(() => undefined);
    await page.waitForTimeout(1200);
  }
  await waitForScene(page, "PauseOverlay");
  await expect
    .poll(
      async () => {
        const keys = (await routeStops(page, "PauseOverlay"))?.stops.map((stop) => stop.key) ?? [];
        if (!keys.includes("concede-confirm-yes"))
          await clickStop(page, "concede", "PauseOverlay").catch(() => undefined);
        return keys.includes("concede-confirm-yes");
      },
      { timeout: 30_000, intervals: [1000] },
    )
    .toBe(true);
  await clickStop(page, "concede-confirm-yes", "PauseOverlay");
  await waitForScene(page, "GameOver", 30_000);
  await settle(page);

  // Continue: the run records the void and comes home; it does not open an Aftermath.
  await clickText(page, "Continue the Endeavor", { sceneKey: "GameOver" });
  await waitForScene(page, "EndeavorHub", 30_000);
  await waitFor(
    async () => ((await findVisibleText(page, "Helicarrier shop", "EndeavorHub")).length > 0 ? true : null),
    "the shop is back",
    15_000,
  );

  // The stored run: one void settlement, no draft, no attempt, the same XP and the same roll count.
  const stored = await page.evaluate(async () => {
    const mod = await import("/src/endeavor/endeavor-service.ts");
    const [summary] = await mod.endeavorService().listRuns();
    const run = summary ? await mod.endeavorService().loadRun(summary.id) : null;
    if (!run) return null;
    const settlements = run.history.filter((event: { kind: string }) => event.kind === "settle");
    return {
      pendingSettlement: run.pendingSettlement !== null,
      activeAttempt: run.activeAttempt !== null,
      settlements: settlements.length,
      outcome: (settlements[0]?.detail as { outcome?: string } | undefined)?.outcome ?? null,
      xp: run.agents.map((agent) => agent.xp),
      tech: run.agents.map((agent) => agent.shieldTech),
      debrief: run.debrief,
      rolls: run.shared.rolls.length,
    };
  });
  expect(stored).toMatchObject({
    pendingSettlement: false,
    activeAttempt: false,
    settlements: 1,
    outcome: "void",
    debrief: null,
  });
  expect(stored?.xp).toEqual(beforeConcede!.xp);
  expect(stored?.rolls).toBe(beforeConcede!.rolls);
  expect(stored?.tech).toEqual([null, null]);

  // The run is still openable after a reload: a void is not a dead end.
  await page.reload();
  await waitForScene(page, "Title", 30_000);
  await clickText(page, "Endeavor", { sceneKey: "Title" });
  await waitForScene(page, "EndeavorShelf");
  const open = await stopWithPrefix(page, "EndeavorShelf", "open:");
  expect(open, "the voided run is still on the shelf").not.toBeNull();
  await clickStop(page, open!, "EndeavorShelf");
  await waitForScene(page, "EndeavorHub");

  expect(errors).toEqual([]);
});
