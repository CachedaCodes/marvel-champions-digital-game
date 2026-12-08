/**
 * The Helicarrier's home of one visit: the read of the run (by id), the shop (`@mc/endeavor`'s `restockShop` and
 * `resolveShopChoice`, each saved with a conditional write), Delete run with its confirmation, and the way back to the
 * shelf. The routed page (`mc-endeavor-hub-route`) draws what `paint` sets; the scene is only its identity.
 *
 * Opening this screen draws nothing: the shop is read with `shopViewOf`, and the run's random stream only moves when a
 * confirmed press reaches the package. Every write goes through `EndeavorService.saveRun`, so a run another writer moved
 * on is said and reloaded rather than overwritten.
 */
import {
  resolveShopChoice,
  restockShop,
  shopViewOf,
  type EndeavorRun,
  type PoolAspect,
  type ShopTier,
} from "@mc/endeavor";
import { endeavorService } from "../../../endeavor/endeavor-service.js";
import { t } from "../../../i18n/translate.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import "../../../views/endeavor/mc-endeavor-hub-page/mc-endeavor-hub-page.js";
import { ENDEAVOR_HUB_EVENT } from "../../../views/endeavor/mc-endeavor-hub-page/mc-endeavor-hub-page.types.js";
import type { EndeavorHubEvent } from "../../../views/endeavor/mc-endeavor-hub-page/mc-endeavor-hub-page.types.js";
import type { CampaignRouteStart, CampaignScreenView } from "../../campaign/shared/campaign-screen-host.js";
import { SCENES } from "../../keys.js";
import type { EndeavorHubData } from "../routes.js";
import { hubPageModelOf, type EndeavorHubState } from "./page-model.js";

export function startEndeavorHubScreen(
  start: CampaignRouteStart<"mc-endeavor-hub-page", EndeavorHubData>,
): CampaignScreenView<"mc-endeavor-hub-page"> {
  const { scene, data, host, hints } = start;
  const state: EndeavorHubState = {
    run: null,
    shop: null,
    loading: true,
    failure: null,
    confirmingDelete: false,
    confirmingRestock: false,
    choosingTier: null,
    error: null,
  };
  /** A delete is in flight: a second tap on Delete run must not delete twice. */
  let deleting = false;
  /** A shop write is in flight: a second press must not roll the dice again over the same read. */
  let saving = false;

  const scroller = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);

  /** Asks for another screen through the host; a refused hand-over gives the page back. */
  const go = (key: string, data?: object): Promise<boolean> =>
    host.navigate(() => requestScreenAsync(scene, key, data));

  /** Reads the run by id; a run that is gone (or a read that failed) is said on the page, with the way back. */
  const load = async (): Promise<void> => {
    if (data.runId === "") {
      state.loading = false;
      state.failure = "missing";
      host.draw();
      return;
    }
    const outcome = await host.load("run", () => endeavorService().loadRun(data.runId));
    if (outcome.status === "stale") return;
    if (outcome.status === "error") {
      state.loading = false;
      state.failure = "unreadable";
      host.draw();
      return;
    }
    state.run = outcome.value;
    state.shop = outcome.value === null ? null : shopViewOf(outcome.value);
    state.loading = false;
    state.failure = outcome.value === null ? "missing" : null;
    host.draw();
  };

  /**
   * Deletes the run and goes back to the shelf. The write is not cancelled by leaving; the navigation is checked
   * against the visit after it answers.
   */
  const remove = async (): Promise<void> => {
    if (deleting) return;
    deleting = true;
    state.confirmingDelete = false;
    state.error = null;
    try {
      await endeavorService().deleteRun(data.runId);
    } catch {
      deleting = false;
      if (!host.alive) return;
      state.error = t("endeavor.hub.deleteFailed");
      host.draw();
      return;
    }
    deleting = false;
    if (!host.alive) return;
    const accepted = await go(SCENES.endeavorShelf);
    // A refused hand-over leaves the page up: the run is gone, so the page says it rather than offering Delete again.
    if (!accepted && host.alive) {
      state.run = null;
      state.shop = null;
      state.failure = "missing";
      host.draw();
    }
  };

  /**
   * Writes `next` back over the revision and token this screen read, and shows the run as stored. A refused write is a
   * conflict: the newer record is loaded and said, never overwritten, and the unsaved change is dropped so the shop on
   * the page is the one that is really stored.
   */
  const commit = async (next: EndeavorRun): Promise<void> => {
    if (saving) return;
    saving = true;
    state.error = null;
    try {
      const saved = await endeavorService().saveRun(next);
      if (!host.alive) return;
      state.confirmingRestock = false;
      state.choosingTier = null;
      if (saved.ok) {
        state.run = saved.run;
        state.shop = shopViewOf(saved.run);
        host.draw();
        return;
      }
      const reloaded = await endeavorService().loadRun(next.id);
      if (!host.alive) return;
      state.run = reloaded;
      state.shop = reloaded === null ? null : shopViewOf(reloaded);
      state.failure = reloaded === null ? "missing" : null;
      state.error = t("endeavor.helicarrier.conflict");
      host.draw();
    } catch {
      if (!host.alive) return;
      state.confirmingRestock = false;
      state.choosingTier = null;
      state.error = t("endeavor.helicarrier.failed");
      host.draw();
    } finally {
      saving = false;
    }
  };

  /** The only place the shop's dice are rolled: a confirmed Restock, one package call, then the conditional save. */
  const restock = (): void => {
    if (!state.run) return;
    const outcome = restockShop(state.run);
    if (!outcome.ok) {
      state.confirmingRestock = false;
      state.error = outcome.problems.join(" ") || t("endeavor.helicarrier.failed");
      host.draw();
      return;
    }
    void commit(outcome.run);
  };

  /** Answers a rolled 6 with the Aspect the Agent picked, saved the same way as a restock. */
  const pickAspect = (tier: ShopTier, aspect: PoolAspect): void => {
    if (!state.run || state.choosingTier !== tier) return;
    const outcome = resolveShopChoice(state.run, tier, aspect);
    if (!outcome.ok) {
      state.choosingTier = null;
      state.error = outcome.problems.join(" ") || t("endeavor.helicarrier.failed");
      host.draw();
      return;
    }
    void commit(outcome.run);
  };

  /** B: the open dialog first (a modal answers B before the page does), then the way back to the shelf. */
  const cancel = (): void => {
    if (state.confirmingRestock || state.choosingTier !== null) {
      state.confirmingRestock = false;
      state.choosingTier = null;
      host.draw();
      return;
    }
    void go(SCENES.endeavorShelf);
  };

  const heard = (detail: EndeavorHubEvent): void => {
    switch (detail.type) {
      case "back":
        return void go(SCENES.endeavorShelf);
      case "delete-run":
        state.confirmingDelete = true;
        state.error = null;
        host.draw();
        return;
      case "keep-run":
        state.confirmingDelete = false;
        host.draw();
        return;
      case "confirm-delete":
        return void remove();
      case "restock":
        if (state.confirmingDelete) return;
        state.confirmingRestock = true;
        state.error = null;
        host.draw();
        return;
      case "keep-shop":
        state.confirmingRestock = false;
        host.draw();
        return;
      case "confirm-restock":
        return restock();
      case "choose-aspect": {
        // Only a space that rolled a 6 is waiting for an answer; any other space has nothing to choose.
        if (state.confirmingDelete) return;
        const space = state.shop?.spaces.find((candidate) => candidate.tier === detail.tier);
        if (!space || space.state !== "unresolved") return;
        state.choosingTier = detail.tier;
        state.error = null;
        host.draw();
        return;
      }
      case "pick-aspect":
        return pickAspect(detail.tier, detail.aspect);
    }
  };

  host.element.addEventListener(ENDEAVOR_HUB_EVENT, (event) => heard((event as CustomEvent<EndeavorHubEvent>).detail));
  void load();

  return {
    ready: () => true,
    paint: (page, leases, frame) => {
      page.model = hubPageModelOf({
        frame,
        state,
        leases,
        glyphs: { back: hints.glyph("back"), restock: hints.glyph("open") },
      });
    },
    // A dialog over the page owns the focus route: its answers are the only stops while it is up.
    arrange: (keys) => {
      if (state.confirmingRestock) return keys.filter((key) => key === "keep-shop" || key === "confirm-restock");
      if (state.choosingTier !== null) return keys.filter((key) => key.startsWith("aspect:") || key === "close-choice");
      return keys;
    },
    // The card hover stays out of a dialog's way.
    hoverBlocked: () => state.confirmingRestock || state.choosingTier !== null,
    focus: () => ({
      onCancel: cancel,
      onScroll: (_dx, dy) => scroller()?.scrollBy({ top: dy }),
      onPage: (direction) => scroller()?.scrollBy({ top: direction * (scroller()?.clientHeight ?? 0) * 0.9 }),
      onHomeEnd: (edge) => {
        const page = scroller();
        if (page) page.scrollTop = edge === "home" ? 0 : page.scrollHeight;
      },
    }),
  };
}
