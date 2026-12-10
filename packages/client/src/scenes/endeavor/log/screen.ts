/**
 * The run log of one visit: the read of the run (by id) and the way back to the Helicarrier. Nothing else — the log is
 * read-only, so there is no write, no confirmation and no draw. Undo stays where it is, as the Helicarrier's one action.
 */
import { endeavorService } from "../../../endeavor/endeavor-service.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import "../../../views/endeavor/mc-endeavor-log-page/mc-endeavor-log-page.js";
import {
  ENDEAVOR_LOG_EVENT,
  type EndeavorLogEvent,
} from "../../../views/endeavor/mc-endeavor-log-page/mc-endeavor-log-page.types.js";
import type { CampaignRouteStart, CampaignScreenView } from "../../campaign/shared/campaign-screen-host.js";
import { SCENES } from "../../keys.js";
import type { EndeavorLogData } from "../routes.js";
import { logPageModelOf, logStateFor } from "./page-model.js";

export function startEndeavorLogScreen(
  start: CampaignRouteStart<"mc-endeavor-log-page", EndeavorLogData>,
): CampaignScreenView<"mc-endeavor-log-page"> {
  const { scene, data, host, hints } = start;
  const state = logStateFor();

  const scroller = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);

  const go = (key: string, handOff?: object): Promise<boolean> =>
    host.navigate(() => requestScreenAsync(scene, key, handOff));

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

  const cancel = (): void => {
    void go(SCENES.endeavorHub, { runId: data.runId });
  };

  const heard = (detail: EndeavorLogEvent): void => {
    switch (detail.type) {
      case "back":
        return cancel();
    }
  };

  host.element.addEventListener(ENDEAVOR_LOG_EVENT, (event) => heard((event as CustomEvent<EndeavorLogEvent>).detail));
  void load();

  return {
    ready: () => true,
    paint: (page, _leases, frame) => {
      page.model = logPageModelOf({ frame, state, glyphs: { back: hints.glyph("back") } });
    },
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
