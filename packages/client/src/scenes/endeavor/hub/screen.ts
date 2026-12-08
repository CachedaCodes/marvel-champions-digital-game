/**
 * The run home of one visit: the read of the run (by id), Delete run with its confirmation, and the way back to the
 * shelf. The routed page (`mc-endeavor-hub-route`) draws what `paint` sets; the scene is only its identity.
 */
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
    loading: true,
    failure: null,
    confirmingDelete: false,
    error: null,
  };
  /** A delete is in flight: a second tap on Delete run must not delete twice. */
  let deleting = false;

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
      state.failure = "missing";
      host.draw();
    }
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
    }
  };

  host.element.addEventListener(ENDEAVOR_HUB_EVENT, (event) => heard((event as CustomEvent<EndeavorHubEvent>).detail));
  void load();

  return {
    ready: () => true,
    paint: (page, leases, frame) => {
      page.model = hubPageModelOf({ frame, state, leases, glyphs: { back: hints.glyph("back") } });
    },
    focus: () => ({
      onCancel: () => void go(SCENES.endeavorShelf),
      onScroll: (_dx, dy) => scroller()?.scrollBy({ top: dy }),
      onPage: (direction) => scroller()?.scrollBy({ top: direction * (scroller()?.clientHeight ?? 0) * 0.9 }),
      onHomeEnd: (edge) => {
        const page = scroller();
        if (page) page.scrollTop = edge === "home" ? 0 : page.scrollHeight;
      },
    }),
  };
}
