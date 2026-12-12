/**
 * The Reality map's page model: the full 6 × 10 campaign, which DZs this build can launch, and the open launch dialog
 * with its encounter and modular-set choices.
 *
 * The record is the authority. Opening the page only reads; choosing a DZ or an encounter changes nothing stored; the
 * launch happens in `screen.ts`, which draws the seed and saves the run. The map's launch button is dimmed by the
 * package's own `launchCheck`, so the page and the rule cannot disagree.
 */
import {
  DROP_ZONES,
  ENCOUNTER_MODULAR_SETS,
  REALITIES,
  countedCardsOf,
  dropZoneOf,
  heroTierOf,
  influenceTierOf,
  isRepeatPlay,
  launchCheck,
  modularTierOf,
  playableHeroesOf,
  rewardModularSetsOf,
  seatedAgentOf,
  type AgentId,
  type DropZoneRecord,
  type EndeavorLaunchChoice,
  type EndeavorRun,
  type RealityNumber,
} from "@mc/endeavor";
import type { CardId } from "@mc/content";
import { POOL_ENCOUNTER_SETS, currentCardsById } from "../../../content/pool.js";
import { t } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { encounterArtOf } from "../../../view/endeavor-art.js";
import { runDateLabel } from "../../../view/endeavor-shelf-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import { currentAgentLabelOf } from "../../../view/endeavor-hub-model.js";
import {
  dzLabelOf,
  dzRewardLabelOf,
  encounterNameOf,
  endeavorDifficultyLabelOf,
  influenceTierLabelOf,
  modularTierLabelOf,
  realityLabelOf,
} from "../../../view/endeavor-map-model.js";
import type {
  EndeavorLaunchDialogModel,
  EndeavorMapPageModel,
  EndeavorRealityMapModel,
  EndeavorSeatModel,
  EndeavorTierBandModel,
} from "../../../views/endeavor/mc-endeavor-map-page/mc-endeavor-map-page.types.js";
import type { HintGlyph } from "@mc/ui";

/** The band order and width of the four Hero-Tier columns over the ten DZ columns, read from the same tier rule. */
const ALL_DZ = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const TIER_BANDS: readonly { tier: "C" | "B" | "A" | "S"; span: number; dzs: readonly number[] }[] = (
  ["C", "B", "A", "S"] as const
).map((tier) => ({
  tier,
  span: ALL_DZ.filter((dz) => influenceTierOf(dz) === tier).length,
  // The columns themselves, for a phone, where one tier is shown at a time.
  dzs: ALL_DZ.filter((dz) => influenceTierOf(dz) === tier),
}));

/** What the map holds while its screen is open. */
export interface EndeavorMapScreenState {
  run: EndeavorRun | null;
  loading: boolean;
  /** Why there is no run to show: gone (`missing`) or the read failed (`unreadable`); null while there is one. */
  failure: "missing" | "unreadable" | null;
  /** The DZ whose launch dialog is open, or null. */
  openDz: { readonly reality: number; readonly dz: number } | null;
  /** The chosen encounter of the open DZ, by scenario id. */
  encounterId: string | null;
  /** The chosen set ids: which sets pay on a first play, and which come into play (and pay) on a repeat. */
  rewardSetIds: readonly string[];
  /** The hero each Agent commands for the open Reality: the launch dialog's Deploy step (ticket 14). */
  heroIds: Record<AgentId, string | null>;
  launching: boolean;
  error: string | null;
}

/** A new map visit: nothing read, nothing open. */
export function mapStateFor(): EndeavorMapScreenState {
  return {
    run: null,
    loading: true,
    failure: null,
    openDz: null,
    encounterId: null,
    rewardSetIds: [],
    heroIds: { A1: null, A2: null },
    launching: false,
    error: null,
  };
}

/** The sets the scenario brings, in its printed order: what is in play for that encounter. */
export function modularSetIdsOf(scenarioId: string | null): readonly string[] {
  if (scenarioId === null) return [];
  return ENCOUNTER_MODULAR_SETS[scenarioId] ?? [];
}

/** The highest-tiered printed sets, up to two: `tieredOnly` drops sets the checklist does not print. */
function highestSetsOf(scenarioId: string | null, tieredOnly: boolean): readonly string[] {
  const top = rewardModularSetsOf(modularSetIdsOf(scenarioId));
  return tieredOnly ? top.filter((id) => modularTierOf(id) !== null) : top;
}

/** The default reward sets for a first play: the two highest M tiers, per the printed default. */
export function defaultRewardSetIdsOf(scenarioId: string | null): readonly string[] {
  return highestSetsOf(scenarioId, true);
}

/**
 * The default selection for a repeat play: up to two of the encounter's printed sets, highest tier first. A set outside
 * the checklist may still be brought (it comes into play and simply pays nothing), so it is not filtered out.
 */
export function defaultRepeatSetIdsOf(scenarioId: string | null): readonly string[] {
  return highestSetsOf(scenarioId, false);
}

/** Whether the run has cleared the open Drop Zone: its next Attempt is a repeat play, where the sets are the choice. */
export function isRepeatState(state: EndeavorMapScreenState): boolean {
  const open = state.openDz;
  return open !== null && state.run !== null && isRepeatPlay(state.run, open.reality, open.dz);
}

/**
 * How the set selection may change, from the number of sets the encounter prints and whether this is a repeat. A first
 * play's list is fixed and only the two that pay change (two of three or more); a repeat brings one or two, so one is the
 * floor. `locked` means the row is information, not a control.
 */
export function selectionRulesOf(
  printedCount: number,
  repeat: boolean,
): { readonly locked: boolean; readonly min: number; readonly max: number } {
  if (repeat) {
    return { locked: printedCount <= 1, min: printedCount === 0 ? 0 : 1, max: Math.min(2, printedCount) };
  }
  const size = Math.min(2, printedCount);
  return { locked: printedCount <= 2, min: size, max: size };
}

/** The selection a newly opened dialog starts with: the reward defaults, or the repeat's sets to bring. */
export function defaultSetIdsOf(state: EndeavorMapScreenState): readonly string[] {
  return isRepeatState(state) ? defaultRepeatSetIdsOf(state.encounterId) : defaultRewardSetIdsOf(state.encounterId);
}

/** The hero an Agent last commanded at a Reality, read from the launch record that seated it. */
function lastSeatOf(run: EndeavorRun, reality: number, agent: AgentId): string | null {
  const launches = run.history.filter(
    (event) => event.kind === "launch" && "reality" in event.detail && event.detail.reality === reality,
  );
  const last = launches.at(-1);
  if (!last || !("heroCardIds" in last.detail)) return null;
  const hero = last.detail.heroCardIds[agent === "A1" ? 0 : 1];
  return hero === undefined ? null : String(hero);
}

/**
 * The heroes a newly opened DZ starts with, per Agent: the last hero that Agent commanded in this Reality, else its
 * current identity when it was recruited here, else the first hero it recruited here (ticket 14). Null when the Agent has
 * no hero in this Reality at all, which the launch refuses as `hero_not_seated`.
 */
export function defaultHeroIdsOf(run: EndeavorRun, reality: number): Record<AgentId, string | null> {
  const defaultOf = (agent: AgentId): string | null => {
    const roster = playableHeroesOf(run, agent, reality as RealityNumber);
    const last = lastSeatOf(run, reality, agent);
    if (last !== null && roster.some((hero) => String(hero) === last)) return last;
    const current = run.agents.find((seated) => seated.id === agent)?.identityCardId;
    if (current !== undefined && roster.some((hero) => String(hero) === String(current))) return String(current);
    return roster[0] === undefined ? null : String(roster[0]);
  };
  return { A1: defaultOf("A1"), A2: defaultOf("A2") };
}

/** The choice the package's launch rules judge, out of what the dialog holds. */
export function launchChoiceOf(state: EndeavorMapScreenState): EndeavorLaunchChoice | null {
  const open = state.openDz;
  if (open === null) return null;
  // A repeat play brings the selected sets and nothing else; a first play brings all the printed ones, and the selection
  // only says which of them pay.
  const repeat = isRepeatState(state);
  return {
    reality: open.reality,
    dz: open.dz,
    scenarioId: state.encounterId ?? "",
    modularSetIds: repeat ? state.rewardSetIds : modularSetIdsOf(state.encounterId),
    rewardModularSetIds: state.rewardSetIds,
    heroCardIds: [state.heroIds.A1 as CardId | null, state.heroIds.A2 as CardId | null],
  };
}

/** A set's display name from the app's encounter-set pool, never blank. */
export function modularSetNameOf(setId: string): string {
  return POOL_ENCOUNTER_SETS.find((set) => (set.id as string) === setId)?.name ?? setId;
}

/** One DZ tile. A cleared DZ says so: its next Attempt is a repeat play with the modular sets as the choice. */
function cellOf(
  row: DropZoneRecord,
  open: EndeavorMapScreenState["openDz"],
  run: EndeavorRun | null,
): EndeavorRealityMapModel["cells"][number] {
  const cleared = run !== null && isRepeatPlay(run, row.reality, row.dz);
  return {
    reality: row.reality,
    dz: row.dz,
    tier: row.tier,
    label: dzLabelOf(row.dz),
    difficulty: endeavorDifficultyLabelOf(row.difficulty),
    difficultyKind: row.difficulty,
    xp: t("endeavor.map.xp", { xp: row.xp }),
    reward: dzRewardLabelOf(row),
    playable: row.playable,
    lockedLabel: row.playable ? null : t("endeavor.map.locked"),
    clearedLabel: cleared ? t("endeavor.map.cleared") : null,
    selected: open?.reality === row.reality && open.dz === row.dz,
  };
}

function realitiesOf(
  open: EndeavorMapScreenState["openDz"],
  run: EndeavorRun | null,
): readonly EndeavorRealityMapModel[] {
  return REALITIES.map((reality) => ({
    number: reality.number,
    label: realityLabelOf(reality),
    cells: DROP_ZONES.filter((row) => row.reality === reality.number).map((row) => cellOf(row, open, run)),
  }));
}

/** A hero's display name from the app's own card pool, never blank. */
function heroNameOf(identityCardId: string): string {
  const card = currentCardsById().get(String(identityCardId));
  return card ? cardDisplayName(card) : String(identityCardId);
}

/** "Tier C", or null when the card is not a tiered hero. */
function heroTierLabelOf(identityCardId: string): string | null {
  const tier = heroTierOf(identityCardId as CardId);
  return tier === undefined ? null : t(`endeavor.hero.tier.${tier}`);
}

/**
 * One Agent's Deploy row: the hero they command and every hero they recruited in this Reality. The deck label is the
 * counted size the chosen hero would play with, which is what makes a 16-card identity set at the 50-card ceiling visible
 * before Launch refuses it.
 */
function seatOfAgent(run: EndeavorRun, agent: AgentId, reality: number, heroId: string | null): EndeavorSeatModel {
  const seated = run.agents.find((candidate) => candidate.id === agent);
  const roster = playableHeroesOf(run, agent, reality as RealityNumber);
  const chosen = heroId !== null && roster.some((hero) => String(hero) === heroId) ? heroId : null;
  const deck = seated === undefined || chosen === null ? seated?.deck : seatedAgentOf(seated, chosen as CardId).deck;
  return {
    agent,
    label: currentAgentLabelOf(agent),
    heroName: chosen === null ? t("endeavor.map.noHero") : heroNameOf(chosen),
    tierLabel: chosen === null ? null : heroTierLabelOf(chosen),
    deckLabel: deck === undefined ? "" : t("endeavor.map.heroDeck", { count: countedCardsOf(deck) }),
    options: roster.map((hero) => ({
      cardId: String(hero),
      name: heroNameOf(String(hero)),
      tierLabel: heroTierLabelOf(String(hero)),
      selected: String(hero) === chosen,
    })),
    locked: roster.length <= 1,
  };
}

/** The launch dialog's model, or null when no DZ is open. */
function dialogOf(state: EndeavorMapScreenState): EndeavorLaunchDialogModel | null {
  const open = state.openDz;
  const run = state.run;
  if (open === null || !run) return null;
  const row = dropZoneOf(open.reality, open.dz);
  if (!row) return null;

  const scenarioId = state.encounterId;
  const printed = modularSetIdsOf(scenarioId);
  const repeat = isRepeatState(state);
  const rules = selectionRulesOf(printed.length, repeat);
  const choice = launchChoiceOf(state);
  const check = choice === null ? null : launchCheck(run, choice);
  const launchable = check?.ok === true && !state.launching;

  return {
    heading: t("endeavor.map.dialogHeading", {
      reality: String(open.reality).padStart(2, "0"),
      dz: open.dz,
    }),
    repeatLabel: repeat ? t("endeavor.map.repeat") : null,
    difficulty: endeavorDifficultyLabelOf(row.difficulty),
    reward: dzRewardLabelOf(row),
    // The Encounter the dialog would launch, so the Agent sees who they are about to face.
    picture: scenarioId === null ? null : encounterArtOf(scenarioId),
    heroesHeading: t("endeavor.map.heroesHeading"),
    heroesHint: t("endeavor.map.heroesHint"),
    // The Deploy step: each Agent names the hero commanding this Reality (ticket 14).
    agents: run.agents.map((agent) => seatOfAgent(run, agent.id, open.reality, state.heroIds[agent.id])),
    encountersHeading: t("endeavor.map.encounters"),
    encounters: [...row.scenarioIds, ...row.optionalScenarioIds].map((id) => ({
      id,
      name: encounterNameOf(id),
      selected: id === scenarioId,
      optional: row.optionalScenarioIds.includes(id),
    })),
    optionalLabel: t("endeavor.map.optional"),
    modularHeading: repeat ? t("endeavor.map.modularRepeat") : t("endeavor.map.modular"),
    modularHint:
      printed.length === 0
        ? t("endeavor.map.modularNone")
        : repeat
          ? t("endeavor.map.modularRepeatHint")
          : printed.length > 2
            ? t("endeavor.map.modularHint")
            : null,
    modulars: printed.map((id) => {
      const tier = modularTierOf(id);
      return {
        id,
        name: modularSetNameOf(id),
        tier,
        tierLabel: modularTierLabelOf(tier),
        rewardSet: state.rewardSetIds.includes(id),
        // A first play chooses among three or more; a repeat switches sets except when the encounter prints only one.
        locked: rules.locked,
      };
    }),
    rewardSetLabel: t("endeavor.map.rewardSet"),
    launch: {
      label: state.launching ? t("endeavor.map.launching") : t("endeavor.map.launch"),
      enabled: launchable,
      reason: check && !check.ok ? (check.problems[0]?.message ?? null) : null,
      busy: state.launching,
    },
    closeLabel: t("endeavor.map.close"),
  };
}

/** The whole page. */
export function mapPageModelOf(input: {
  readonly frame: CampaignFrame;
  readonly state: EndeavorMapScreenState;
  readonly glyph: HintGlyph | null;
}): EndeavorMapPageModel {
  const { frame, state, glyph } = input;
  const run = state.run;
  const tiers: EndeavorTierBandModel[] = TIER_BANDS.map((band) => ({
    tier: band.tier,
    label: influenceTierLabelOf(band.tier),
    span: band.span,
    dzs: band.dzs,
  }));
  return {
    phone: frame.phone,
    topBar: {
      backLabel: frame.phone ? "◂" : t("endeavor.map.back"),
      backName: t("endeavor.map.back").replace(/^◂\s*/, ""),
      title: t("endeavor.map.title"),
      right: run ? runDateLabel(run.createdAt) : "",
      backGlyph: glyph,
    },
    intro: t("endeavor.map.intro"),
    tiers,
    realities: state.loading || state.failure ? [] : realitiesOf(state.openDz, run),
    dialog: dialogOf(state),
    error: state.error,
    failed: state.failure
      ? {
          message: t(state.failure === "missing" ? "endeavor.map.notFound" : "endeavor.map.loadFailed"),
          backLabel: t("endeavor.map.backToHub"),
        }
      : null,
    loading: state.loading,
    reading: t("endeavor.map.reading"),
  };
}
