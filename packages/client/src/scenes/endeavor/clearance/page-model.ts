/**
 * The Clearance page model: both Agents' toggle, the selected Agent's standing and Life Model Decoy access,
 * and the four Specialization columns of the shared document — every rank's fixed grant, who claimed it, the
 * free Follow that switches columns, and the Claim on this Agent's next rank.
 *
 * The record is the authority, read through the package's own derivation (`clearanceStateOf` replays the
 * claim events) and refusals (`clearanceCheck`, `chooseSpecializationCheck`): a dimmed button and a refused
 * claim say the same sentence. Opening the page draws nothing and writes nothing.
 */
import type { AnyCard } from "@mc/content";
import {
  CLEARANCE_RANKS,
  SPECIALIZATIONS,
  chooseSpecializationCheck,
  clearanceCheck,
  clearanceCostOf,
  clearanceRewardOf,
  clearanceStateOf,
  clearanceTileOf,
  lmdAccessOf,
  nextClearanceRankOf,
  specializationAspectOf,
  type AgentId,
  type ClearanceRank,
  type EndeavorRun,
  type LmdAccess,
  type Specialization,
} from "@mc/endeavor";
import type { HintGlyph, PictureSource } from "@mc/ui";
import { artFor } from "../../../art/art-source.js";
import { currentCardsById } from "../../../content/pool.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { currentAgentLabelOf, shopCostLabelOf } from "../../../view/endeavor-hub-model.js";
import { runDateLabel } from "../../../view/endeavor-shelf-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import type {
  EndeavorClearanceAgentTab,
  EndeavorClearanceColumnModel,
  EndeavorClearanceConfirmModel,
  EndeavorClearancePageModel,
  EndeavorClearanceRankModel,
} from "../../../views/endeavor/mc-endeavor-clearance-page/mc-endeavor-clearance-page.types.js";

/** What the Clearance page holds while its screen is open. */
export interface EndeavorClearanceState {
  run: EndeavorRun | null;
  /** The Agent whose standing, access and next ranks the page shows. */
  selectedAgent: AgentId;
  /** The rank whose claim question is up; null when none is. */
  claiming: { readonly specialization: Specialization; readonly rank: ClearanceRank } | null;
  loading: boolean;
  /** Why there is no run to show: gone (`missing`) or the read failed (`unreadable`); null while there is one. */
  failure: "missing" | "unreadable" | null;
  /** A claim or switch is being written: a second press must not act on the same read. */
  busy: boolean;
  error: string | null;
}

/** A new Clearance visit: nothing read, Agent 1 shown, no question up. */
export function clearanceStateFor(): EndeavorClearanceState {
  return {
    run: null,
    selectedAgent: "A1",
    claiming: null,
    loading: true,
    failure: null,
    busy: false,
    error: null,
  };
}

const specLabelOf = (spec: Specialization): string => t(`endeavor.clearance.spec.${spec}`);

const padRank = (rank: number): string => String(rank).padStart(2, "0");

const cardOf = (cardId: string): AnyCard | undefined => currentCardsById().get(cardId);

const nameOf = (cardId: string): string => {
  const card = cardOf(cardId);
  return card ? cardDisplayName(card) : cardId;
};

/** A granted card's scan for its cell, held through the visit's leases; the cell's `card-id` carries the hover. */
function pictureOf(leases: PictureLeases, cardId: string): PictureSource | null {
  const card = cardOf(cardId);
  if (!card) return null;
  const held = leases.image(artFor(card, { kind: "front" }));
  return { src: held.src, missing: t("inspect.noScan"), ...(held.retry !== undefined ? { retry: held.retry } : {}) };
}

/** What a cell grants, in words ("Get Ready", "Life Model Decoy access", "+1 Mastery Unit", "Start"). */
function rewardLabelOf(specialization: Specialization, rank: ClearanceRank): string {
  const reward = clearanceRewardOf(specialization, rank);
  switch (reward.kind) {
    case "start":
      return t("endeavor.clearance.start");
    case "card":
      return nameOf(String(reward.cardId));
    case "lmd":
      return t("endeavor.clearance.lmdReward");
    case "mastery-unit":
      return t("endeavor.clearance.masteryReward");
  }
}

function lmdLineOf(access: LmdAccess, agent: string): string {
  switch (access) {
    case "standard":
      return t("endeavor.clearance.lmdStandard", { agent });
    case "advanced":
      return t("endeavor.clearance.lmdAdvanced", { agent });
    case "none":
      return t("endeavor.clearance.lmdNone", { agent });
  }
}

function rankModelOf(input: {
  readonly run: EndeavorRun;
  readonly state: EndeavorClearanceState;
  readonly agent: AgentId;
  readonly specialization: Specialization;
  readonly rank: ClearanceRank;
  readonly next: ClearanceRank | null;
  readonly leases: PictureLeases;
  readonly claimed: readonly {
    readonly specialization: Specialization;
    readonly rank: ClearanceRank;
    readonly agent: AgentId;
  }[];
}): EndeavorClearanceRankModel {
  const { run, state, agent, specialization, rank, next, leases, claimed } = input;
  const reward = clearanceRewardOf(specialization, rank);
  const claims = claimed.filter((claim) => claim.specialization === specialization && claim.rank === rank);
  let status: string | null = null;
  if (claims.length > 0) {
    status =
      rank === 5
        ? t("endeavor.clearance.crossed", {
            agent: [...new Set(claims.map((claim) => currentAgentLabelOf(claim.agent)))].join(", "),
          })
        : t("endeavor.clearance.claimedBy", { agent: currentAgentLabelOf(claims[0]!.agent) });
  }

  let claim: EndeavorClearanceRankModel["claim"] = null;
  if (next === rank) {
    const check = clearanceCheck(run, agent, specialization, rank);
    claim = {
      label: t("endeavor.clearance.claimLabel", { rank: padRank(rank), cost: shopCostLabelOf(clearanceCostOf(rank)) }),
      enabled: check.ok && !state.busy,
      reason: state.busy ? t("endeavor.clearance.busy") : check.ok ? null : (check.problems[0]?.message ?? null),
    };
  }

  return {
    rank,
    rankLabel: t("endeavor.clearance.rank", { rank: padRank(rank) }),
    costLabel: rank === 1 ? t("endeavor.clearance.start") : shopCostLabelOf(clearanceCostOf(rank)),
    rewardLabel: rewardLabelOf(specialization, rank),
    cardId: reward.kind === "card" ? String(reward.cardId) : null,
    picture: reward.kind === "card" ? pictureOf(leases, String(reward.cardId)) : null,
    status,
    claim,
  };
}

function columnModelOf(
  run: EndeavorRun,
  state: EndeavorClearanceState,
  specialization: Specialization,
  leases: PictureLeases,
): EndeavorClearanceColumnModel {
  const agent = state.selectedAgent;
  const other: AgentId = agent === "A1" ? "A2" : "A1";
  const derived = clearanceStateOf(run);
  const current = derived.specializationByAgent[agent] === specialization;
  const heldByOther = derived.specializationByAgent[other] === specialization;
  const title = specLabelOf(specialization);

  let follow: EndeavorClearanceColumnModel["follow"] = null;
  if (!current && !heldByOther) {
    const check = chooseSpecializationCheck(run, agent, specialization);
    follow = {
      label: t("endeavor.clearance.follow", { specialization: title }),
      enabled: check.ok && !state.busy,
      reason: state.busy ? t("endeavor.clearance.busy") : check.ok ? null : (check.problems[0]?.message ?? null),
    };
  }

  const next = nextClearanceRankOf(run, agent, specialization);
  return {
    specialization,
    title,
    subtitle: t("endeavor.clearance.specAspect", { aspect: t(`aspect.${specializationAspectOf(specialization)}`) }),
    current,
    status: current
      ? t("endeavor.clearance.following")
      : heldByOther
        ? t("endeavor.clearance.heldBy", { agent: currentAgentLabelOf(other) })
        : null,
    follow,
    ranks: CLEARANCE_RANKS.map((rank) =>
      rankModelOf({ run, state, agent, specialization, rank, next, leases, claimed: derived.claims }),
    ),
  };
}

/** The claim question, while the rank it asks about is still claimable; null otherwise. */
function dialogOf(state: EndeavorClearanceState): EndeavorClearanceConfirmModel | null {
  const pending = state.claiming;
  const run = state.run;
  if (!pending || !run) return null;
  const check = clearanceCheck(run, state.selectedAgent, pending.specialization, pending.rank);
  if (!check.ok) return null;
  return {
    heading: t("endeavor.clearance.claimHeading"),
    body: t("endeavor.clearance.claimBody", {
      agent: currentAgentLabelOf(state.selectedAgent),
      cost: shopCostLabelOf(check.cost),
      specialization: specLabelOf(pending.specialization),
      rank: padRank(pending.rank),
      reward: rewardLabelOf(pending.specialization, pending.rank),
    }),
    keepLabel: t("endeavor.clearance.claimKeep"),
    confirmLabel: t("endeavor.clearance.claimConfirm"),
  };
}

export function clearancePageModelOf(input: {
  readonly frame: CampaignFrame;
  readonly state: EndeavorClearanceState;
  readonly leases: PictureLeases;
  readonly glyph: HintGlyph | null;
}): EndeavorClearancePageModel {
  const { frame, state, leases, glyph } = input;
  const run = state.run;
  const agent = state.selectedAgent;
  const tile = run ? clearanceTileOf(run, agent) : null;

  return {
    phone: frame.phone,
    topBar: {
      backLabel: frame.phone ? "◂" : t("endeavor.clearance.back"),
      backName: t("endeavor.clearance.title"),
      title: t("endeavor.clearance.title"),
      right: run ? runDateLabel(run.createdAt) : "",
      backGlyph: glyph,
    },
    intro: t("endeavor.clearance.intro"),
    agentsHeading: t("endeavor.clearance.agentsHeading"),
    agents: run
      ? run.agents.map<EndeavorClearanceAgentTab>((seated) => ({
          agent: seated.id,
          title: currentAgentLabelOf(seated.id),
          selected: seated.id === agent,
        }))
      : [],
    standingHeading: t("endeavor.clearance.standingHeading"),
    standing:
      !run || tile === null || tile.specialization === null
        ? run
          ? t("endeavor.clearance.standingNone", { agent: currentAgentLabelOf(agent) })
          : ""
        : t("endeavor.clearance.standing", {
            agent: currentAgentLabelOf(agent),
            specialization: specLabelOf(tile.specialization),
            rank: padRank(tile.rank),
          }),
    lmdHeading: t("endeavor.clearance.lmdHeading"),
    lmd: run ? lmdLineOf(lmdAccessOf(run, agent), currentAgentLabelOf(agent)) : "",
    columnsHeading: t("endeavor.clearance.columnsHeading"),
    columns: run ? SPECIALIZATIONS.map((spec) => columnModelOf(run, state, spec, leases)) : [],
    dialog: dialogOf(state),
    error: state.error,
    failed: state.failure
      ? {
          message: state.failure === "missing" ? t("endeavor.clearance.notFound") : t("endeavor.clearance.loadFailed"),
          backLabel: t("endeavor.clearance.backToHub"),
        }
      : null,
    loading: state.loading,
    reading: t("endeavor.clearance.loading"),
  };
}
