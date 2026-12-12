/**
 * The H.E.R.O. page model: both Agents' documents (the 6 × 4 matrix with each cell's three derived checkboxes and its
 * recruit), the campaign's next step, and the shared Candidate Pool.
 *
 * The record is the authority: `markedSlotsOf` replays the win log, `progressOf` derives the cell the Agent owes, and
 * `lockedRealityOf` answers Hero Lock. Opening the page draws nothing and writes nothing.
 */
import type { AgentId, EndeavorRun, InfluenceTier, RealityNumber } from "@mc/endeavor";
import {
  INFLUENCE_TIERS,
  REALITY_NUMBERS,
  isImplementedTier,
  lockedRealityOf,
  markedSlotsOf,
  nextInfluenceCellOf,
  progressOf,
} from "@mc/endeavor";
import type { HintGlyph, PictureSource } from "@mc/ui";
import { artFor } from "../../../art/art-source.js";
import { currentCardsById } from "../../../content/pool.js";
import { heroPictureOf } from "../../../dom/hero-picture.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { currentAgentLabelOf } from "../../../view/endeavor-hub-model.js";
import { runDateLabel } from "../../../view/endeavor-shelf-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import type {
  EndeavorHeroAgentTab,
  EndeavorHeroCandidateModel,
  EndeavorHeroCellModel,
  EndeavorHeroPageModel,
  EndeavorHeroRealityModel,
  EndeavorHeroRecruitDialogModel,
} from "../../../views/endeavor/mc-endeavor-hero-page/mc-endeavor-hero-page.types.js";

/** What the H.E.R.O. page holds while its screen is open. */
export interface EndeavorHeroState {
  run: EndeavorRun | null;
  /** The Agent whose document the page shows. */
  selectedAgent: AgentId;
  /** The recruit dialog is up. */
  recruitOpen: boolean;
  loading: boolean;
  /** Why there is no run to show: gone (`missing`) or the read failed (`unreadable`); null while there is one. */
  failure: "missing" | "unreadable" | null;
  /** A recruit is being written: a second press must not act on the same read. */
  busy: boolean;
  error: string | null;
}

/** A new H.E.R.O. visit: nothing read, Agent 1's document shown, no dialog. */
export function heroStateFor(): EndeavorHeroState {
  return {
    run: null,
    selectedAgent: "A1",
    recruitOpen: false,
    loading: true,
    failure: null,
    busy: false,
    error: null,
  };
}

const tierLabelOf = (tier: InfluenceTier): string => t(`endeavor.hero.tier.${tier}`);

const realityLabelOf = (reality: number): string => `Reality ${String(reality).padStart(2, "0")}`;

const cardOf = (cardId: unknown) => currentCardsById().get(String(cardId));

function pictureOf(leases: PictureLeases, cardId: unknown, size: "tile" | "large" = "tile"): PictureSource | null {
  const card = cardOf(cardId);
  if (!card) return null;
  const hero = heroPictureOf(card.type === "hero_identity" ? card : undefined, leases, size);
  if (hero.src !== null) {
    return { src: hero.src, cover: hero.cover, ...(hero.retry !== undefined ? { retry: hero.retry } : {}) };
  }
  const held = leases.image(artFor(card, { kind: "front" }));
  return { src: held.src, missing: t("inspect.noScan"), ...(held.retry !== undefined ? { retry: held.retry } : {}) };
}

const nameOf = (cardId: unknown): string => {
  const card = cardOf(cardId);
  return card ? cardDisplayName(card) : String(cardId);
};

function cellOf(
  run: EndeavorRun,
  agent: AgentId,
  reality: number,
  tier: InfluenceTier,
  leases: PictureLeases,
): EndeavorHeroCellModel {
  const seated = run.agents.find((candidate) => candidate.id === agent);
  const recruit = seated?.heroDocument[reality as 1]?.[tier]?.recruit ?? null;
  const target = nextInfluenceCellOf(reality as 1, tier);
  // A target cell this build does not run is no promise: Reality 04's Tier A and S print only Heroic rows.
  const targetInBuild = target !== null && isImplementedTier(target.reality, target.tier);
  return {
    tier,
    tierLabel: tierLabelOf(tier),
    boxes: markedSlotsOf(run, reality as 1, tier),
    recruit: recruit === null ? null : nameOf(recruit),
    // A cell that holds a hero wears that hero's own art: the document reads as a sheet of character cards.
    picture: recruit === null ? null : pictureOf(leases, recruit, "large"),
    target:
      target === null
        ? t("endeavor.hero.noNextCell")
        : targetInBuild
          ? t("endeavor.hero.cellTarget", { tier: tierLabelOf(target.tier) })
          : t("endeavor.hero.cellOutOfScope"),
  };
}

function realitiesOf(run: EndeavorRun, agent: AgentId, leases: PictureLeases): readonly EndeavorHeroRealityModel[] {
  return REALITY_NUMBERS.map((reality) => {
    const earth = `Earth-${["616", "1610", "8311", "982", "1815", "4321"][reality - 1]}`;
    return {
      reality,
      label: `${realityLabelOf(reality)} · ${earth}`,
      cells: INFLUENCE_TIERS.map((tier) => cellOf(run, agent, reality, tier, leases)),
    };
  });
}

function candidateModelOf(
  candidate: EndeavorRun["shared"]["candidates"][number],
  leases: PictureLeases,
): EndeavorHeroCandidateModel {
  return {
    cardId: String(candidate.identityCardId),
    name: nameOf(candidate.identityCardId),
    tierLabel: tierLabelOf(candidate.tier),
    revealedBy: t("endeavor.hero.revealedBy", { agent: currentAgentLabelOf(candidate.revealedBy) }),
    picture: pictureOf(leases, candidate.identityCardId),
  };
}

/** The candidates the selected Agent may recruit into its current cell. */
function eligibleCandidatesOf(
  run: EndeavorRun,
  agent: AgentId,
): {
  readonly cell: { reality: RealityNumber; tier: InfluenceTier } | null;
  readonly candidates: readonly EndeavorRun["shared"]["candidates"][number][];
} {
  const progress = progressOf(run, agent);
  if (progress.step !== "recruit") return { cell: null, candidates: [] };
  const target = nextInfluenceCellOf(progress.reality, progress.tier);
  if (target === null) return { cell: null, candidates: [] };
  const candidates = run.shared.candidates.filter(
    (candidate) => candidate.tier === target.tier && lockedRealityOf(run, candidate.identityCardId) === null,
  );
  return { cell: { reality: progress.reality, tier: progress.tier }, candidates };
}

function progressTextOf(run: EndeavorRun, agent: AgentId): string {
  const progress = progressOf(run, agent);
  const reality = realityLabelOf(progress.reality);
  const tier = tierLabelOf(progress.tier);
  switch (progress.step) {
    case "play":
      return t("endeavor.hero.progressPlay", { reality, tier });
    case "recruit":
      return t("endeavor.hero.progressRecruit", {
        reality,
        tier,
        target: tierLabelOf(nextInfluenceCellOf(progress.reality, progress.tier)?.tier ?? progress.tier),
      });
    case "complete":
      return t("endeavor.hero.progressComplete");
  }
}

export function heroPageModelOf(input: {
  readonly frame: CampaignFrame;
  readonly state: EndeavorHeroState;
  readonly leases: PictureLeases;
  readonly glyph: HintGlyph | null;
}): EndeavorHeroPageModel {
  const { frame, state, leases, glyph } = input;
  const run = state.run;
  const agent = state.selectedAgent;
  const eligibility = run ? eligibleCandidatesOf(run, agent) : { cell: null, candidates: [] };
  const dialog: EndeavorHeroRecruitDialogModel | null =
    state.recruitOpen && eligibility.cell
      ? {
          heading: t("endeavor.hero.recruitHeading"),
          intro: t("endeavor.hero.recruitIntro", {
            target: tierLabelOf(
              nextInfluenceCellOf(eligibility.cell.reality, eligibility.cell.tier)?.tier ?? eligibility.cell.tier,
            ),
          }),
          closeLabel: t("endeavor.hero.recruitClose"),
          candidates: eligibility.candidates.map((candidate) => candidateModelOf(candidate, leases)),
        }
      : null;

  return {
    phone: frame.phone,
    topBar: {
      backLabel: frame.phone ? "◂" : t("endeavor.hero.back"),
      backName: t("endeavor.hero.title"),
      title: t("endeavor.hero.title"),
      right: run ? runDateLabel(run.createdAt) : "",
      backGlyph: glyph,
    },
    intro: t("endeavor.hero.intro"),
    agentsHeading: t("endeavor.hero.agentsHeading"),
    agents: run
      ? run.agents.map<EndeavorHeroAgentTab>((seated) => ({
          agent: seated.id,
          title: currentAgentLabelOf(seated.id),
          selected: seated.id === agent,
        }))
      : [],
    progressHeading: t("endeavor.hero.progressHeading"),
    progress: run ? progressTextOf(run, agent) : "",
    matrixHeading: t("endeavor.hero.matrixHeading"),
    realities: run ? realitiesOf(run, agent, leases) : [],
    candidatesHeading: t("endeavor.hero.candidatesHeading"),
    candidates: run ? run.shared.candidates.map((candidate) => candidateModelOf(candidate, leases)) : [],
    candidatesEmpty: t("endeavor.hero.candidatesEmpty"),
    recruit:
      run && eligibility.cell
        ? {
            label: t("endeavor.hero.recruitAction"),
            enabled: eligibility.candidates.length > 0 && !state.busy,
            reason:
              eligibility.candidates.length === 0
                ? t("endeavor.hero.noCandidates")
                : state.busy
                  ? t("endeavor.hero.busy")
                  : null,
          }
        : null,
    dialog,
    error: state.error,
    failed: state.failure
      ? {
          message: state.failure === "missing" ? t("endeavor.hero.notFound") : t("endeavor.hero.loadFailed"),
          backLabel: t("endeavor.hero.backToHub"),
        }
      : null,
    loading: state.loading,
    reading: t("endeavor.hero.loading"),
  };
}
