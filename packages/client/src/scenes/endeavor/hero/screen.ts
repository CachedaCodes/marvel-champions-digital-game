/**
 * One visit to the H.E.R.O. document: the read of the run (by id), the Agent toggle, and the one write this screen makes,
 * the recruit of a candidate into the completed cell's next tier.
 *
 * Nothing is drawn here. A recruit consumes the candidate, writes the Agent's cell and, once both Agents whose completed
 * cell is complete have recruited, returns the unchosen candidates to their tier's deck. Every write is conditional: a
 * conflict reloads and re-shows rather than overwriting another writer.
 */
import type { CardId } from "@mc/content";
import { progressOf, recruitHero, returnUnchosen, type AgentId, type EndeavorRun } from "@mc/endeavor";
import { endeavorService } from "../../../endeavor/endeavor-service.js";
import { t } from "../../../i18n/translate.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import "../../../views/endeavor/mc-endeavor-hero-page/mc-endeavor-hero-page.js";
import {
  ENDEAVOR_HERO_EVENT,
  type EndeavorHeroEvent,
} from "../../../views/endeavor/mc-endeavor-hero-page/mc-endeavor-hero-page.types.js";
import type { CampaignRouteStart, CampaignScreenView } from "../../campaign/shared/campaign-screen-host.js";
import { SCENES } from "../../keys.js";
import type { EndeavorHeroData } from "../routes.js";
import { heroPageModelOf, heroStateFor } from "./page-model.js";

export function startEndeavorHeroScreen(
  start: CampaignRouteStart<"mc-endeavor-hero-page", EndeavorHeroData>,
): CampaignScreenView<"mc-endeavor-hero-page"> {
  const { scene, data, host, hints } = start;
  const state = heroStateFor();
  /** A write is in flight: a second press must not act on the same read. */
  let acting = false;

  const scroller = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);

  /** Asks for another screen through the host; a refused hand-over gives the page back. */
  const go = (key: string, payload?: object): Promise<boolean> =>
    host.navigate(() => requestScreenAsync(scene, key, payload));

  /** Writes `next` over the revision this screen read; a conflict reloads and says so. */
  const save = async (next: EndeavorRun): Promise<EndeavorRun | null> => {
    acting = true;
    state.busy = true;
    state.error = null;
    host.draw();
    try {
      const saved = await endeavorService().saveRun(next);
      if (!host.alive) return null;
      if (saved.ok) {
        state.run = saved.run;
        state.failure = null;
        return saved.run;
      }
      const reloaded = await endeavorService().loadRun(next.id);
      if (!host.alive) return null;
      state.run = reloaded;
      state.failure = reloaded === null ? "missing" : null;
      state.error = t("endeavor.hero.conflict");
      return null;
    } catch {
      if (!host.alive) return null;
      state.error = t("endeavor.hero.saveFailed");
      return null;
    } finally {
      acting = false;
      state.busy = false;
      if (host.alive) host.draw();
    }
  };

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

  /** Recruits the pressed candidate into the selected Agent's current cell, then returns the unchosen when due. */
  const recruit = async (cardId: string): Promise<void> => {
    if (acting || !state.run) return;
    const agent: AgentId = state.selectedAgent;
    const progress = progressOf(state.run, agent);
    if (progress.step !== "recruit") return;
    const at = endeavorService().timestamp();
    const recruited = recruitHero(
      state.run,
      { agent, reality: progress.reality, completedTier: progress.tier, identityCardId: cardId as CardId },
      at,
    );
    if (!recruited.ok) {
      state.error = recruited.problems.map((problem) => problem.message).join(" ") || t("endeavor.hero.saveFailed");
      host.draw();
      return;
    }
    // The unchosen candidates wait for the second Agent's recruit, so this call is a no-op until both are done.
    const returned = returnUnchosen(recruited.value, progress.reality, progress.tier, at);
    state.recruitOpen = false;
    await save(returned);
  };

  const heard = (detail: EndeavorHeroEvent): void => {
    switch (detail.type) {
      case "back":
        return void go(SCENES.endeavorHub, { runId: data.runId });
      case "select-agent":
        if (acting) return;
        state.selectedAgent = detail.agent;
        state.recruitOpen = false;
        host.draw();
        return;
      case "open-recruit":
        if (acting) return;
        state.recruitOpen = true;
        host.draw();
        return;
      case "close-recruit":
        state.recruitOpen = false;
        host.draw();
        return;
      case "recruit":
        return void recruit(detail.cardId);
    }
  };

  host.element.addEventListener(ENDEAVOR_HERO_EVENT, (event) =>
    heard((event as CustomEvent<EndeavorHeroEvent>).detail),
  );
  void load();

  return {
    ready: () => true,
    paint: (page, leases, frame) => {
      page.model = heroPageModelOf({ frame, state, leases, glyph: hints.glyph("back") });
    },
    // The recruit dialog owns the focus route while it is up.
    arrange: (keys) => {
      if (!state.recruitOpen) return keys;
      return keys.filter(
        (key) =>
          key === "close-recruit" ||
          key.startsWith("candidate:") ||
          key === "hero:back" ||
          key === "select-agent:A1" ||
          key === "select-agent:A2",
      );
    },
    hoverBlocked: () => state.recruitOpen,
    focus: () => ({
      onCancel: () => {
        if (state.recruitOpen) {
          state.recruitOpen = false;
          host.draw();
        } else void go(SCENES.endeavorHub, { runId: data.runId });
      },
      onScroll: (_dx, dy) => scroller()?.scrollBy({ top: dy }),
      onPage: (direction) => scroller()?.scrollBy({ top: direction * (scroller()?.clientHeight ?? 0) * 0.9 }),
      onHomeEnd: (edge) => {
        const page = scroller();
        if (page) page.scrollTop = edge === "home" ? 0 : page.scrollHeight;
      },
    }),
  };
}
