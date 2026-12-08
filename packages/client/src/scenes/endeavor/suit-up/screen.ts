/**
 * Suit-Up of one visit: both Agents' choices, the create (`@mc/endeavor`'s `suitUp` through the service), and the
 * navigation to the run home once the run is stored. The routed page (`mc-endeavor-suit-up-route`) draws what `paint`
 * sets; the scene is only its identity.
 */
import type { AgentId, StartingAspect } from "@mc/endeavor";
import { cardId } from "@mc/content";
import { endeavorService } from "../../../endeavor/endeavor-service.js";
import { t } from "../../../i18n/translate.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import "../../../views/endeavor/mc-endeavor-suit-up-page/mc-endeavor-suit-up-page.js";
import { ENDEAVOR_SUIT_UP_EVENT } from "../../../views/endeavor/mc-endeavor-suit-up-page/mc-endeavor-suit-up-page.types.js";
import type { EndeavorSuitUpEvent } from "../../../views/endeavor/mc-endeavor-suit-up-page/mc-endeavor-suit-up-page.types.js";
import type { EndeavorPicks } from "../../../view/endeavor-suit-up-model.js";
import type { CampaignRouteStart, CampaignScreenView } from "../../campaign/shared/campaign-screen-host.js";
import { SCENES } from "../../keys.js";
import type { EndeavorSuitUpData } from "../routes.js";
import { suitUpChoicesOf, suitUpPageModelOf, type EndeavorSuitUpState } from "./page-model.js";

export function startEndeavorSuitUpScreen(
  start: CampaignRouteStart<"mc-endeavor-suit-up-page", EndeavorSuitUpData>,
): CampaignScreenView<"mc-endeavor-suit-up-page"> {
  const { scene, host, hints } = start;
  const state: EndeavorSuitUpState = {
    picks: [
      { hero: null, aspect: null },
      { hero: null, aspect: null },
    ],
    creating: false,
    error: null,
  };

  const scroller = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);

  /** Asks for another screen through the host; a refused hand-over gives the page back. */
  const go = (key: string, data?: object): Promise<boolean> =>
    host.navigate(() => requestScreenAsync(scene, key, data));

  const seatOf = (agent: AgentId): 0 | 1 => (agent === "A1" ? 0 : 1);

  /** Updates one Agent's pick and draws; the other Agent's pick is never touched. */
  const pick = (agent: AgentId, change: Partial<EndeavorPicks[number]>): void => {
    const seat = seatOf(agent);
    const current = state.picks[seat];
    const next: EndeavorPicks =
      seat === 0 ? [{ ...current, ...change }, state.picks[1]] : [state.picks[0], { ...current, ...change }];
    state.picks = next;
    state.error = null;
    host.draw();
  };

  /**
   * Creates the run and opens the run home. The package refuses an illegal set (which the page's disabled action should
   * already have prevented); its reasons are said at the foot of the page, and the choices stay as they were.
   */
  const create = async (): Promise<void> => {
    if (state.creating) return;
    const choices = suitUpChoicesOf(state.picks);
    if (!choices) return;
    state.creating = true;
    state.error = null;
    host.draw();
    const outcome = await endeavorService().createRun(choices);
    if (!host.alive) return;
    if (!outcome.ok) {
      state.creating = false;
      state.error = outcome.problems.length > 0 ? outcome.problems.join(" ") : t("endeavor.suitUp.failed");
      host.draw();
      return;
    }
    const accepted = await go(SCENES.endeavorHub, { runId: outcome.run.id });
    // A refused hand-over leaves the page up: the choices stand and Create run can be pressed again.
    if (!accepted && host.alive) {
      state.creating = false;
      host.draw();
    }
  };

  const heard = (detail: EndeavorSuitUpEvent): void => {
    switch (detail.type) {
      case "back":
        return void go(SCENES.endeavorShelf);
      case "pick-hero":
        return pick(detail.agent, { hero: cardId(detail.hero) });
      case "pick-aspect":
        return pick(detail.agent, { aspect: detail.aspect as StartingAspect });
      case "create":
        return void create();
    }
  };

  host.element.addEventListener(ENDEAVOR_SUIT_UP_EVENT, (event) =>
    heard((event as CustomEvent<EndeavorSuitUpEvent>).detail),
  );

  return {
    ready: () => true,
    paint: (page, leases, frame) => {
      page.model = suitUpPageModelOf({
        frame,
        state,
        leases,
        glyphs: { back: hints.glyph("back"), create: hints.glyph("open") },
      });
    },
    focus: () => ({
      // Start and A with nothing focused: Create run (it says why it is unavailable, dim, until both choices are valid).
      primary: () => (host.stops.has("create") ? "create" : null),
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
