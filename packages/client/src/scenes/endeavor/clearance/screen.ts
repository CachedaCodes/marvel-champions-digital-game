/**
 * One visit to the shared Clearance document: the read of the run (by id), the Agent toggle, the free Follow
 * that switches a column, and the Claim — asked in a dialog, then one package call and the conditional save,
 * like the recruit on the H.E.R.O. page and the Buy on the run home. A claim costs up to 10,000 XP, so the
 * question is never skipped; a refusal says the package's own sentence and writes nothing.
 */
import {
  chooseSpecialization,
  claimClearanceRank,
  type AgentId,
  type ClearanceRank,
  type EndeavorRun,
  type Specialization,
} from "@mc/endeavor";
import { endeavorService } from "../../../endeavor/endeavor-service.js";
import { t } from "../../../i18n/translate.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import "../../../views/endeavor/mc-endeavor-clearance-page/mc-endeavor-clearance-page.js";
import {
  ENDEAVOR_CLEARANCE_EVENT,
  type EndeavorClearanceEvent,
} from "../../../views/endeavor/mc-endeavor-clearance-page/mc-endeavor-clearance-page.types.js";
import type { CampaignRouteStart, CampaignScreenView } from "../../campaign/shared/campaign-screen-host.js";
import { SCENES } from "../../keys.js";
import type { EndeavorClearanceData } from "../routes.js";
import { clearancePageModelOf, clearanceStateFor } from "./page-model.js";

export function startEndeavorClearanceScreen(
  start: CampaignRouteStart<"mc-endeavor-clearance-page", EndeavorClearanceData>,
): CampaignScreenView<"mc-endeavor-clearance-page"> {
  const { scene, data, host, hints } = start;
  const state = clearanceStateFor();
  /** A write is in flight: a second press must not act on the same read. */
  let acting = false;

  const scroller = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);

  /** Asks for another screen through the host; a refused hand-over gives the page back. */
  const go = (key: string, payload?: object): Promise<boolean> =>
    host.navigate(() => requestScreenAsync(scene, key, payload));

  /** Writes `next` over the revision this screen read; a conflict reloads and says so. */
  const save = async (next: EndeavorRun): Promise<void> => {
    acting = true;
    state.busy = true;
    state.error = null;
    host.draw();
    try {
      const saved = await endeavorService().saveRun(next);
      if (!host.alive) return;
      if (saved.ok) {
        state.run = saved.run;
        state.failure = null;
        return;
      }
      const reloaded = await endeavorService().loadRun(next.id);
      if (!host.alive) return;
      state.run = reloaded;
      state.failure = reloaded === null ? "missing" : null;
      state.error = t("endeavor.clearance.conflict");
    } catch {
      if (!host.alive) return;
      state.error = t("endeavor.clearance.saveFailed");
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

  /** Follows the pressed column for the selected Agent: free, and recorded as its own event. */
  const follow = (specialization: Specialization): void => {
    if (acting || !state.run) return;
    const outcome = chooseSpecialization(state.run, state.selectedAgent, specialization, endeavorService().timestamp());
    if (!outcome.ok) {
      state.error = outcome.problems.map((problem) => problem.message).join(" ") || t("endeavor.clearance.saveFailed");
      host.draw();
      return;
    }
    void save(outcome.run);
  };

  /** Claims the rank the dialog is asking about, for the selected Agent. */
  const confirmClaim = (): void => {
    const pending = state.claiming;
    if (acting || !state.run || !pending) return;
    state.claiming = null;
    const agent: AgentId = state.selectedAgent;
    const outcome = claimClearanceRank(
      state.run,
      agent,
      pending.specialization,
      pending.rank as ClearanceRank,
      endeavorService().timestamp(),
    );
    if (!outcome.ok) {
      state.error = outcome.problems.map((problem) => problem.message).join(" ") || t("endeavor.clearance.saveFailed");
      host.draw();
      return;
    }
    void save(outcome.run);
  };

  const heard = (detail: EndeavorClearanceEvent): void => {
    switch (detail.type) {
      case "back":
        return void go(SCENES.endeavorHub, { runId: data.runId });
      case "select-agent":
        if (acting) return;
        state.selectedAgent = detail.agent;
        state.claiming = null;
        host.draw();
        return;
      case "follow":
        return follow(detail.specialization);
      case "claim":
        if (acting) return;
        state.claiming = { specialization: detail.specialization, rank: detail.rank as ClearanceRank };
        state.error = null;
        host.draw();
        return;
      case "confirm-claim":
        return confirmClaim();
      case "keep-claim":
        state.claiming = null;
        host.draw();
        return;
    }
  };

  host.element.addEventListener(ENDEAVOR_CLEARANCE_EVENT, (event) =>
    heard((event as CustomEvent<EndeavorClearanceEvent>).detail),
  );
  void load();

  return {
    ready: () => true,
    paint: (page, leases, frame) => {
      page.model = clearancePageModelOf({ frame, state, leases, glyph: hints.glyph("back") });
    },
    // The claim dialog owns the focus route while it is up.
    arrange: (keys) => {
      if (!state.claiming) return keys;
      return keys.filter(
        (key) =>
          key === "keep-claim" ||
          key === "confirm-claim" ||
          key === "clearance:back" ||
          key === "select-agent:A1" ||
          key === "select-agent:A2",
      );
    },
    hoverBlocked: () => state.claiming !== null,
    focus: () => ({
      onCancel: () => {
        if (state.claiming) {
          state.claiming = null;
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
