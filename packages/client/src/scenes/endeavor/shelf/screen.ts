/**
 * The Endeavor shelf of one visit: the read of the stored runs, the presses (Open, Delete, Keep run, Delete run, New
 * run, Back), the delete and its reload, and the focus rules. The routed page (`mc-endeavor-shelf-route`) draws what
 * `paint` sets; the scene is only its identity.
 *
 * The page decides nothing: this module owns the state, calls `endeavorService()`, and leaves through the visit's
 * `navigate`, so a refused hand-over gives the page back.
 */
import { endeavorService } from "../../../endeavor/endeavor-service.js";
import { t } from "../../../i18n/translate.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import "../../../views/endeavor/mc-endeavor-shelf-page/mc-endeavor-shelf-page.js";
import { ENDEAVOR_SHELF_EVENT } from "../../../views/endeavor/mc-endeavor-shelf-page/mc-endeavor-shelf-page.types.js";
import type { EndeavorShelfEvent } from "../../../views/endeavor/mc-endeavor-shelf-page/mc-endeavor-shelf-page.types.js";
import type { CampaignRouteStart, CampaignScreenView } from "../../campaign/shared/campaign-screen-host.js";
import { SCENES } from "../../keys.js";
import type { EndeavorShelfData } from "../routes.js";
import { shelfPageModelOf, type EndeavorShelfState } from "./page-model.js";

export function startEndeavorShelfScreen(
  start: CampaignRouteStart<"mc-endeavor-shelf-page", EndeavorShelfData>,
): CampaignScreenView<"mc-endeavor-shelf-page"> {
  const { scene, host, hints } = start;
  const state: EndeavorShelfState = {
    summaries: [],
    confirming: null,
    loading: true,
    loadFailed: false,
    error: null,
  };
  /** A delete is in flight: a second tap on Delete run must not delete twice. */
  let deleting = false;

  const scroller = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);

  /** Asks for another screen through the host: input and draws stop while the request is out, and only an accepted one ends the visit. */
  const go = (key: string, data?: object): Promise<boolean> =>
    host.navigate(() => requestScreenAsync(scene, key, data));

  /** Reads the shelf; only the newest read of the open visit is taken in. */
  const load = async (): Promise<void> => {
    const outcome = await host.load("runs", () => endeavorService().listRuns());
    if (outcome.status === "stale") return;
    if (outcome.status === "error") {
      state.loadFailed = true;
      state.loading = false;
      host.draw();
      return;
    }
    state.summaries = outcome.value;
    state.loading = false;
    state.loadFailed = false;
    host.draw();
  };

  /**
   * Deletes the run the row asked about. The write itself is not cancelled by leaving; what it does to the screen is
   * checked against the visit after it answers, so a page that went cannot be drawn or navigated.
   */
  const remove = async (id: string): Promise<void> => {
    if (deleting) return;
    deleting = true;
    state.confirming = null;
    state.error = null;
    try {
      await endeavorService().deleteRun(id);
    } catch {
      deleting = false;
      if (!host.alive) return;
      state.error = t("endeavor.shelf.deleteFailed");
      host.draw();
      return;
    }
    deleting = false;
    if (!host.alive) return;
    await load();
  };

  const heard = (detail: EndeavorShelfEvent): void => {
    switch (detail.type) {
      case "back":
        return void go(SCENES.title);
      case "new-run":
        return void go(SCENES.endeavorSuitUp);
      case "open":
        return void go(SCENES.endeavorHub, { runId: detail.id });
      case "delete":
        state.confirming = detail.id;
        state.error = null;
        host.draw();
        return;
      case "keep":
        state.confirming = null;
        host.draw();
        return;
      case "confirm-delete":
        return void remove(detail.id);
      case "retry":
        state.loading = true;
        state.loadFailed = false;
        host.draw();
        return void load();
    }
  };

  host.element.addEventListener(ENDEAVOR_SHELF_EVENT, (event) =>
    heard((event as CustomEvent<EndeavorShelfEvent>).detail),
  );
  void load();

  return {
    // The page is drawn at once: its own loading state says the shelf is being read instead of leaving the screen blank.
    ready: () => true,
    paint: (page, _leases, frame) => {
      page.model = shelfPageModelOf({
        frame,
        state,
        glyphs: { back: hints.glyph("back"), newRun: hints.glyph("open") },
      });
    },
    focus: () => ({
      // Start and A with nothing focused: New run, else the failed read's Try again.
      primary: () => (host.stops.has("new-run") ? "new-run" : host.stops.has("retry") ? "retry" : null),
      onCancel: () => void go(SCENES.title),
      onScroll: (_dx, dy) => scroller()?.scrollBy({ top: dy }),
      onPage: (direction) => scroller()?.scrollBy({ top: direction * (scroller()?.clientHeight ?? 0) * 0.9 }),
      onHomeEnd: (edge) => {
        const page = scroller();
        if (page) page.scrollTop = edge === "home" ? 0 : page.scrollHeight;
      },
    }),
  };
}
