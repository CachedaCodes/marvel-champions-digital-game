/**
 * One visit to the Aftermath: the read of the run (by id), the drop-by-drop resolution, and the one exit that commits the
 * Settlement draft and returns to the Helicarrier.
 *
 * Nothing is drawn here: the draft's dice were rolled when `settleEncounter` worked it out, and every press either names
 * an Aspect (**no draw**), takes a card (**no draw**), lets a drained chain pay its compensation, or commits. Every write
 * is conditional; a conflict reloads and re-shows rather than overwriting another writer. A card drop whose whole chain
 * is empty is resolved as compensation as soon as it is reached, so the page never offers an empty bucket.
 */
import type { CardId } from "@mc/content";
import {
  chooseInfluence,
  chooseLeave,
  chooseTech,
  commitSettlement,
  nameDropAspect,
  openDrop,
  takeDropCard,
  type AgentId,
  type EndeavorRun,
  type PoolAspect,
  type SettlementDrop,
  type TechDecision,
} from "@mc/endeavor";
import { endeavorService } from "../../../endeavor/endeavor-service.js";
import { t } from "../../../i18n/translate.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import "../../../views/endeavor/mc-endeavor-aftermath-page/mc-endeavor-aftermath-page.js";
import {
  ENDEAVOR_AFTERMATH_EVENT,
  type EndeavorAftermathEvent,
} from "../../../views/endeavor/mc-endeavor-aftermath-page/mc-endeavor-aftermath-page.types.js";
import type { CampaignRouteStart, CampaignScreenView } from "../../campaign/shared/campaign-screen-host.js";
import { SCENES } from "../../keys.js";
import type { EndeavorAftermathData } from "../routes.js";
import { aftermathPageModelOf, aftermathStateFor } from "./page-model.js";

/** The first drop still waiting on the Agent, or null when all six are resolved. */
const nextDropOf = (run: EndeavorRun): SettlementDrop | null =>
  run.pendingSettlement?.drops.find((drop) => drop.state !== "resolved") ?? null;

export function startEndeavorAftermathScreen(
  start: CampaignRouteStart<"mc-endeavor-aftermath-page", EndeavorAftermathData>,
): CampaignScreenView<"mc-endeavor-aftermath-page"> {
  const { scene, data, host, hints } = start;
  const state = aftermathStateFor();
  /** A write is in flight: a second press must not act on the same read. */
  let acting = false;

  const scroller = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);

  /** Asks for another screen through the host; a refused hand-over gives the page back. */
  const go = (key: string, payload?: object): Promise<boolean> =>
    host.navigate(() => requestScreenAsync(scene, key, payload));

  /**
   * Writes `next` over the revision this screen read. A refusal is a conflict: reload, show the newer record and say so.
   * Returns the stored run, or null when the write did not land.
   */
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
      state.failure = reloaded === null ? "missing" : reloaded.pendingSettlement === null ? "settled" : null;
      state.error = t("endeavor.aftermath.conflict");
      return null;
    } catch {
      if (!host.alive) return null;
      state.error = t("endeavor.aftermath.saveFailed");
      return null;
    } finally {
      acting = false;
      state.busy = false;
      if (host.alive) host.draw();
    }
  };

  /**
   * Resolves every card drop whose whole fallback chain is empty as compensation, in order, without saving. A compensation
   * changes the record; a bucket with cards left changes nothing and waits for the Agent's pick.
   */
  const settleEmptyChains = (run: EndeavorRun): EndeavorRun => {
    let current = run;
    for (;;) {
      const draft = current.pendingSettlement;
      if (!draft) return current;
      const next = draft.drops.find((drop) => drop.state !== "resolved");
      if (!next || next.state !== "card") return current;
      const opened = openDrop(current, next.n);
      if (!opened.ok) return current;
      if (!opened.changed) return current;
      current = opened.run;
    }
  };

  /** Reads the run by id; a run that is gone, unreadable or already settled is said on the page. */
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
    state.failure = outcome.value === null ? "missing" : outcome.value.pendingSettlement === null ? "settled" : null;
    if (state.failure === null && outcome.value) {
      // A drop that reached an empty chain pays at once, so the page never shows an empty bucket.
      const settled = settleEmptyChains(outcome.value);
      host.draw();
      if (settled !== outcome.value) await save(settled);
      return;
    }
    host.draw();
  };

  /** Answers the next drop's rolled 6. Naming an Aspect draws nothing; the empty-chain check may then pay compensation. */
  const pickAspect = (aspect: PoolAspect): void => {
    if (acting || !state.run) return;
    const drop = nextDropOf(state.run);
    if (!drop || drop.state !== "aspect") return;
    const named = nameDropAspect(state.run, drop.n, aspect);
    if (!named.ok) {
      state.error = named.problems.map((problem) => problem.message).join(" ") || t("endeavor.aftermath.saveFailed");
      host.draw();
      return;
    }
    void save(settleEmptyChains(named.run));
  };

  /** Takes the Agent's card out of the next drop's open bucket. */
  const takeCard = (cardId: string): void => {
    if (acting || !state.run) return;
    const drop = nextDropOf(state.run);
    if (!drop || drop.state !== "card") return;
    const taken = takeDropCard(state.run, drop.n, cardId as CardId);
    if (!taken.ok) {
      state.error = taken.problems.map((problem) => problem.message).join(" ") || t("endeavor.aftermath.saveFailed");
      host.draw();
      return;
    }
    void save(settleEmptyChains(taken.run));
  };

  /**
   * The Aftermath's one exit: commit the draft, write it once, and go back to the Helicarrier. A run whose draft another
   * writer already committed goes home instead of writing a second time (the commit is a no-op by design).
   */
  const leave = async (): Promise<void> => {
    if (acting) return;
    const run = state.run;
    if (!run) {
      void go(SCENES.endeavorHub, { runId: data.runId });
      return;
    }
    if (!run.pendingSettlement) {
      void go(SCENES.endeavorHub, { runId: run.id });
      return;
    }
    // A drained chain has no choice left, so the exit resolves it; anything else still needs the Agent.
    const ready = settleEmptyChains(run);
    if (nextDropOf(ready)) {
      state.error = t("endeavor.aftermath.leaveBlocked");
      host.draw();
      return;
    }
    const committed = commitSettlement(ready, endeavorService().timestamp());
    if (!committed.ok) {
      state.error =
        committed.problems.map((problem) => problem.message).join(" ") || t("endeavor.aftermath.settleFailed");
      host.draw();
      return;
    }
    if (!committed.committed) {
      void go(SCENES.endeavorHub, { runId: run.id });
      return;
    }
    const saved = await save(committed.run);
    if (!host.alive) return;
    // A conflict may have landed the settlement elsewhere; the reloaded record decides, not this stale answer.
    if (saved === null && state.run?.pendingSettlement) return;
    void go(SCENES.endeavorHub, { runId: run.id });
  };

  /**
   * Answers one Agent's SHIELD Tech offer. A card press is a `take` on a first loss and a `swap` when the Agent already
   * holds one; the page's own buttons send `none`, `keep` or `enhance` directly.
   */
  const chooseTechFor = (agent: AgentId, decision: TechDecision): void => {
    if (acting || !state.run) return;
    const chosen = chooseTech(state.run, agent, decision);
    if (!chosen.ok) {
      state.error = chosen.problems.map((problem) => problem.message).join(" ") || t("endeavor.aftermath.saveFailed");
      host.draw();
      return;
    }
    void save(chosen.run);
  };

  const chooseTechCard = (agent: AgentId, cardId: CardId): void => {
    if (!state.run) return;
    const offer = state.run.pendingSettlement?.tech.find((candidate) => candidate.agent === agent);
    if (!offer) return;
    chooseTechFor(agent, offer.kind === "take" ? { kind: "take", cardId } : { kind: "swap", cardId });
  };

  /**
   * Answers one Agent's influence award: reveal the next-tier hero now, or append the tier's Loot Drop to the draft. A
   * reveal may leave the draft as it was; a loot adds a drop, which the empty-chain check may then pay as compensation.
   */
  const chooseInfluenceFor = (agent: AgentId, choice: "reveal" | "loot"): void => {
    if (acting || !state.run) return;
    const chosen = chooseInfluence(state.run, agent, choice);
    if (!chosen.ok) {
      state.error = chosen.problems.map((problem) => problem.message).join(" ") || t("endeavor.aftermath.saveFailed");
      host.draw();
      return;
    }
    void save(settleEmptyChains(chosen.run));
  };

  /**
   * Answers one Agent's Reality-completion choice (ticket 22): send a recruited hero On Leave — recorded on the
   * draft, applied at the commit — or append the printed Drop to the draft, which the empty-chain check may then
   * pay as compensation.
   */
  const chooseLeaveFor = (
    agent: AgentId,
    choice: { readonly kind: "drop" } | { readonly kind: "leave"; readonly cardId: string },
  ): void => {
    if (acting || !state.run) return;
    const chosen = chooseLeave(
      state.run,
      agent,
      choice.kind === "drop" ? { kind: "drop" } : { kind: "leave", identityCardId: choice.cardId as CardId },
    );
    if (!chosen.ok) {
      state.error = chosen.problems.map((problem) => problem.message).join(" ") || t("endeavor.aftermath.saveFailed");
      host.draw();
      return;
    }
    void save(settleEmptyChains(chosen.run));
  };

  const heard = (detail: EndeavorAftermathEvent): void => {
    switch (detail.type) {
      case "back":
      case "leave":
        return void leave();
      case "pick-aspect":
        return pickAspect(detail.aspect as PoolAspect);
      case "take-card":
        return takeCard(detail.cardId);
      case "tech-card":
        return chooseTechCard(detail.agent, detail.cardId as CardId);
      case "tech-decision":
        return chooseTechFor(detail.agent, { kind: detail.kind });
      case "influence-choice":
        return chooseInfluenceFor(detail.agent, detail.choice);
      case "leave-choice":
        return chooseLeaveFor(detail.agent, detail.choice);
    }
  };

  host.element.addEventListener(ENDEAVOR_AFTERMATH_EVENT, (event) =>
    heard((event as CustomEvent<EndeavorAftermathEvent>).detail),
  );
  void load();

  return {
    ready: () => true,
    paint: (page, leases, frame) => {
      page.model = aftermathPageModelOf({ frame, state, leases, glyph: hints.glyph("back") });
    },
    focus: () => ({
      onCancel: () => void leave(),
      onScroll: (_dx, dy) => scroller()?.scrollBy({ top: dy }),
      onPage: (direction) => scroller()?.scrollBy({ top: direction * (scroller()?.clientHeight ?? 0) * 0.9 }),
      onHomeEnd: (edge) => {
        const page = scroller();
        if (page) page.scrollTop = edge === "home" ? 0 : page.scrollHeight;
      },
    }),
  };
}
