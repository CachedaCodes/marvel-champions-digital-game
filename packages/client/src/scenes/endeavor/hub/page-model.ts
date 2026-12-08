/**
 * The run home's page model: the run's name, both Agents (hero, Aspect, deck size, XP) and the run's actions. The run
 * record is the authority; the card pool only names the heroes, and `view/endeavor-hub-model.ts` words the numbers.
 */
import type { EndeavorAgent, EndeavorRun } from "@mc/endeavor";
import type { HintGlyph } from "@mc/ui";
import { currentCardsById } from "../../../content/pool.js";
import { heroPictureOf } from "../../../dom/hero-picture.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { runDateLabel } from "../../../view/endeavor-shelf-model.js";
import { deckSizeLabelOf, deckSizeOf, xpLabelOf } from "../../../view/endeavor-hub-model.js";
import { startingAspectLabelOf } from "../../../view/endeavor-suit-up-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import type {
  EndeavorAgentCardModel,
  EndeavorHubPageModel,
} from "../../../views/endeavor/mc-endeavor-hub-page/mc-endeavor-hub-page.types.js";

/** What the run home holds while its screen is open. */
export interface EndeavorHubState {
  run: EndeavorRun | null;
  loading: boolean;
  /** Why there is no run to show: gone (`missing`) or the read failed (`unreadable`); null while there is one. */
  failure: "missing" | "unreadable" | null;
  confirmingDelete: boolean;
  error: string | null;
}

function agentCardOf(agent: EndeavorAgent, leases: PictureLeases): EndeavorAgentCardModel {
  const identity = currentCardsById().get(String(agent.identityCardId));
  const hero = heroPictureOf(identity, leases, "tile");
  return {
    agent: agent.id,
    title: t("endeavor.suitUp.agent", { number: agent.id === "A1" ? 1 : 2 }),
    heroName: identity ? cardDisplayName(identity) : String(agent.identityCardId),
    cardId: String(agent.identityCardId),
    picture:
      hero.src === null ? null : { src: hero.src, cover: hero.cover, ...(hero.retry ? { retry: hero.retry } : {}) },
    aspect: startingAspectLabelOf(agent.startingAspect),
    deck: deckSizeLabelOf(deckSizeOf(agent.deck)),
    xp: xpLabelOf(agent.xp),
  };
}

export function hubPageModelOf(input: {
  readonly frame: CampaignFrame;
  readonly state: EndeavorHubState;
  readonly leases: PictureLeases;
  readonly glyphs: { readonly back: HintGlyph | null };
}): EndeavorHubPageModel {
  const { frame, state, leases, glyphs } = input;
  const run = state.run;
  return {
    phone: frame.phone,
    topBar: {
      backLabel: frame.phone ? "◂" : t("endeavor.hub.back"),
      backName: t("endeavor.hub.back").replace(/^◂\s*/, ""),
      title: t("endeavor.hub.title"),
      right: run ? runDateLabel(run.createdAt) : "",
      backGlyph: glyphs.back,
    },
    runName: run?.name ?? "",
    agentsHeading: t("endeavor.hub.agents"),
    agents: run ? run.agents.map((agent) => agentCardOf(agent, leases)) : [],
    deleteRun: run ? { label: t("endeavor.hub.deleteRun") } : null,
    confirmingDelete: state.confirmingDelete,
    ask: t("endeavor.hub.ask"),
    keepLabel: t("endeavor.hub.keep"),
    confirmDeleteLabel: t("endeavor.hub.confirmDelete"),
    error: state.error,
    failed: state.failure
      ? {
          message: state.failure === "missing" ? t("endeavor.hub.notFound") : t("endeavor.hub.loadFailed"),
          backLabel: t("endeavor.hub.backToShelf"),
        }
      : null,
    loading: state.loading,
    reading: t("endeavor.hub.loading"),
  };
}
