/**
 * The Reality map's page model: the full 6 × 10 campaign, which DZs this build can launch, and the open launch dialog
 * with its encounter and modular-set choices.
 *
 * The record is the authority. Opening the page only reads; choosing a DZ or an encounter changes nothing stored; the
 * launch happens in `screen.ts`, which draws the seed and saves the run. The map's launch button is dimmed by the
 * package's own `launchCheck`, so the page and the rule cannot disagree.
 */
import type { Scenario } from "@mc/content";
import {
  DROP_ZONES,
  ENCOUNTER_MODULAR_SETS,
  REALITIES,
  dropZoneOf,
  influenceTierOf,
  launchCheck,
  modularTierOf,
  rewardModularSetsOf,
  type DropZoneRecord,
  type EndeavorLaunchChoice,
  type EndeavorRun,
} from "@mc/endeavor";
import { POOL_ENCOUNTER_SETS, POOL_SCENARIOS } from "../../../content/pool.js";
import { t } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { runDateLabel } from "../../../view/endeavor-shelf-model.js";
import {
  dzLabelOf,
  dzRewardLabelOf,
  endeavorDifficultyLabelOf,
  influenceTierLabelOf,
  modularTierLabelOf,
  realityLabelOf,
} from "../../../view/endeavor-map-model.js";
import type {
  EndeavorLaunchDialogModel,
  EndeavorMapPageModel,
  EndeavorRealityMapModel,
  EndeavorTierBandModel,
} from "../../../views/endeavor/mc-endeavor-map-page/mc-endeavor-map-page.types.js";
import type { HintGlyph } from "@mc/ui";

/** The band order and width of the four Hero-Tier columns over the ten DZ columns, read from the same tier rule. */
const ALL_DZ = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const TIER_BANDS: readonly { tier: "C" | "B" | "A" | "S"; span: number }[] = (["C", "B", "A", "S"] as const).map(
  (tier) => ({
    tier,
    span: ALL_DZ.filter((dz) => influenceTierOf(dz) === tier).length,
  }),
);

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
  /** The sets whose rewards count; at most two, a subset of the open encounter's modular sets. */
  rewardSetIds: readonly string[];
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
    launching: false,
    error: null,
  };
}

/** The scenario record behind an id, or undefined when this build's pool does not hold it. */
function scenarioOf(id: string): Scenario | undefined {
  return POOL_SCENARIOS.find((scenario) => (scenario.id as string) === id);
}

/** The sets the scenario brings, in its printed order: what is in play for that encounter. */
export function modularSetIdsOf(scenarioId: string | null): readonly string[] {
  if (scenarioId === null) return [];
  return ENCOUNTER_MODULAR_SETS[scenarioId] ?? [];
}

/** The default reward sets for an encounter: the two highest M tiers, per the spec's automatic reading. */
export function defaultRewardSetIdsOf(scenarioId: string | null): readonly string[] {
  const inPlay = modularSetIdsOf(scenarioId);
  return rewardModularSetsOf(inPlay).filter((id) => modularTierOf(id) !== null);
}

/** The choice the package's launch rules judge, out of what the dialog holds. */
export function launchChoiceOf(state: EndeavorMapScreenState): EndeavorLaunchChoice | null {
  const open = state.openDz;
  if (open === null) return null;
  return {
    reality: open.reality,
    dz: open.dz,
    scenarioId: state.encounterId ?? "",
    modularSetIds: modularSetIdsOf(state.encounterId),
    rewardModularSetIds: state.rewardSetIds,
  };
}

/** The scenario's display name, never blank even when the pool cannot name the id. */
export function encounterNameOf(scenarioId: string): string {
  return scenarioOf(scenarioId)?.name ?? scenarioId;
}

/** A set's display name from the app's encounter-set pool, never blank. */
export function modularSetNameOf(setId: string): string {
  return POOL_ENCOUNTER_SETS.find((set) => (set.id as string) === setId)?.name ?? setId;
}

/** One DZ tile. */
function cellOf(row: DropZoneRecord, open: EndeavorMapScreenState["openDz"]): EndeavorRealityMapModel["cells"][number] {
  return {
    reality: row.reality,
    dz: row.dz,
    tier: row.tier,
    label: dzLabelOf(row.dz),
    difficulty: endeavorDifficultyLabelOf(row.difficulty),
    xp: t("endeavor.map.xp", { xp: row.xp }),
    reward: dzRewardLabelOf(row),
    playable: row.playable,
    lockedLabel: row.playable ? null : t("endeavor.map.locked"),
    selected: open?.reality === row.reality && open.dz === row.dz,
  };
}

function realitiesOf(open: EndeavorMapScreenState["openDz"]): readonly EndeavorRealityMapModel[] {
  return REALITIES.map((reality) => ({
    number: reality.number,
    label: realityLabelOf(reality),
    cells: DROP_ZONES.filter((row) => row.reality === reality.number).map((row) => cellOf(row, open)),
  }));
}

/** The launch dialog's model, or null when no DZ is open. */
function dialogOf(state: EndeavorMapScreenState): EndeavorLaunchDialogModel | null {
  const open = state.openDz;
  const run = state.run;
  if (open === null || !run) return null;
  const row = dropZoneOf(open.reality, open.dz);
  if (!row) return null;

  const scenarioId = state.encounterId;
  const inPlay = modularSetIdsOf(scenarioId);
  const choice = launchChoiceOf(state);
  const check = choice === null ? null : launchCheck(run, choice);
  const launchable = check?.ok === true && !state.launching;

  return {
    heading: t("endeavor.map.dialogHeading", {
      reality: String(open.reality).padStart(2, "0"),
      dz: open.dz,
    }),
    difficulty: endeavorDifficultyLabelOf(row.difficulty),
    reward: dzRewardLabelOf(row),
    encountersHeading: t("endeavor.map.encounters"),
    encounters: [...row.scenarioIds, ...row.optionalScenarioIds].map((id) => ({
      id,
      name: encounterNameOf(id),
      selected: id === scenarioId,
      optional: row.optionalScenarioIds.includes(id),
    })),
    optionalLabel: t("endeavor.map.optional"),
    modularHeading: t("endeavor.map.modular"),
    modularHint:
      inPlay.length === 0 ? t("endeavor.map.modularNone") : inPlay.length > 2 ? t("endeavor.map.modularHint") : null,
    modulars: inPlay.map((id) => {
      const tier = modularTierOf(id);
      return {
        id,
        name: modularSetNameOf(id),
        tier,
        tierLabel: modularTierLabelOf(tier),
        rewardSet: state.rewardSetIds.includes(id),
        // Two sets or fewer are all counted; a third makes the choice real.
        locked: inPlay.length <= 2,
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
    realities: state.loading || state.failure ? [] : realitiesOf(state.openDz),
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
