/**
 * The run log's page model: every event the record carries, newest first, and every die the run drew, in draw order.
 *
 * It is a pure read. The record is the authority for every line — the wording is the one `@mc/endeavor` already stores in
 * `RunEvent.result` and in `Roll.result` — so this module only numbers, orders and dates them. Nothing here writes, draws
 * or rolls: the log exists to show why the run is what it is.
 */
import type { EndeavorRun, RunEvent } from "@mc/endeavor";
import type { HintGlyph } from "@mc/ui";
import { artLanguageNow } from "../../../art/art-source.js";
import type { CardLanguage } from "../../../art/card-language.js";
import { t } from "../../../i18n/translate.js";
import type { MessageKey } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { currentAgentLabelOf } from "../../../view/endeavor-hub-model.js";
import { runDateLabel } from "../../../view/endeavor-shelf-model.js";
import type {
  EndeavorLogEventModel,
  EndeavorLogPageModel,
  EndeavorLogRollModel,
} from "../../../views/endeavor/mc-endeavor-log-page/mc-endeavor-log-page.types.js";

/** What the log holds while its screen is open: the run, and why there may be none. */
export interface EndeavorLogState {
  run: EndeavorRun | null;
  loading: boolean;
  /** Why there is no run to show: gone (`missing`) or the read failed (`unreadable`); null while there is one. */
  failure: "missing" | "unreadable" | null;
}

/** A new log screen's state: nothing read yet. */
export function logStateFor(): EndeavorLogState {
  return { run: null, loading: true, failure: null };
}

/** Each event kind in words, so a settlement and an undo read at a glance. */
const KIND_LABEL: Readonly<Record<RunEvent["kind"], MessageKey>> = {
  purchase: "endeavor.log.kind.purchase",
  sell: "endeavor.log.kind.sell",
  "learn-aspect": "endeavor.log.kind.learnAspect",
  "research-and-development": "endeavor.log.kind.researchAndDevelopment",
  "clearance-claim": "endeavor.log.kind.clearanceClaim",
  "clearance-specialization": "endeavor.log.kind.clearanceSpecialization",
  "trade-asset": "endeavor.log.kind.tradeAsset",
  "trade-xp": "endeavor.log.kind.tradeXp",
  "swap-aspects": "endeavor.log.kind.swapAspects",
  equip: "endeavor.log.kind.equip",
  unequip: "endeavor.log.kind.unequip",
  launch: "endeavor.log.kind.launch",
  settle: "endeavor.log.kind.settle",
  undo: "endeavor.log.kind.undo",
  recruit: "endeavor.log.kind.recruit",
  achievement: "endeavor.log.kind.achievement",
  "influence-return": "endeavor.log.kind.influenceReturn",
  "mastery-take": "endeavor.log.kind.masteryTake",
  "mastery-equip": "endeavor.log.kind.masteryEquip",
  "mastery-unequip": "endeavor.log.kind.masteryUnequip",
};

/** The two decisions a player looks for at a glance when asking why the state is what it is. */
const PROMINENT_KINDS: readonly RunEvent["kind"][] = ["settle", "undo", "achievement"];

/** "10 Dec, 2:32 PM": the moment an event was recorded, in the card language's own form. */
export function loggedAtLabelOf(at: string, lang: CardLanguage = artLanguageNow()): string {
  const when = new Date(at);
  if (Number.isNaN(when.getTime())) return at;
  return new Intl.DateTimeFormat(lang, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(when);
}

/** "Agent 1", "Agent 2" or "Shared": who the event belongs to. */
function agentLabelOf(agent: RunEvent["agent"]): string {
  return agent === "shared" ? t("endeavor.log.shared") : currentAgentLabelOf(agent);
}

/** A roll's machine purpose in words. Unknown purposes keep the record's own string rather than inventing a name. */
export function rollPurposeLabelOf(purpose: string): string {
  const [head, ...rest] = purpose.split(":");
  // The tier sits somewhere after the head: `restock:aspect:B`, `restock:offer:B`, `learn-aspect:A`, `influence:reveal:B`.
  const tierIndex = rest.findIndex((part) => /^[A-S]$/.test(part));
  const tier = tierIndex < 0 ? null : (rest[tierIndex] as string);
  const second = rest[0];
  const withTier = (label: string): string => (tier === null ? label : t("endeavor.log.purpose.tier", { label, tier }));
  switch (head) {
    case "restock":
      if (second === "aspect") return withTier(t("endeavor.log.purpose.aspectRoll"));
      if (second === "offer") return withTier(t("endeavor.log.purpose.shopDraw"));
      return purpose;
    case "learn-aspect":
      return withTier(t("endeavor.log.purpose.learnedPack"));
    case "research-and-development":
      return second === "bundle"
        ? t("endeavor.log.purpose.researchBundle")
        : withTier(t("endeavor.log.purpose.researchDraw"));
    case "influence":
      return second === "reveal" ? withTier(t("endeavor.log.purpose.influence")) : purpose;
    case "launch":
      return second === "seed" ? t("endeavor.log.purpose.seed") : purpose;
    case "loot": {
      if (second !== "reward" && second !== "aspect") return purpose;
      const drop = rest.length > 0 ? (rest[rest.length - 1] as string) : null;
      const label = t(second === "aspect" ? "endeavor.log.purpose.lootAspect" : "endeavor.log.purpose.lootReward");
      return drop !== null && /^\d+$/.test(drop) ? t("endeavor.log.purpose.drop", { label, n: drop }) : label;
    }
    default:
      return purpose;
  }
}

function eventsOf(run: EndeavorRun, lang: CardLanguage): readonly EndeavorLogEventModel[] {
  // Newest first: the latest decision is what a player looks for, so the record's order is reversed, never re-sorted.
  return [...run.history].reverse().map((event) => ({
    key: `ev-${event.n}`,
    number: `#${event.n}`,
    at: Number.isNaN(new Date(event.at).getTime()) ? null : event.at,
    time: loggedAtLabelOf(event.at, lang),
    kind: event.kind,
    kindLabel: t(KIND_LABEL[event.kind]),
    agent: agentLabelOf(event.agent),
    result: event.result,
    prominent: PROMINENT_KINDS.includes(event.kind),
  }));
}

function rollsOf(run: EndeavorRun): readonly EndeavorLogRollModel[] {
  return run.shared.rolls.map((roll) => ({
    key: `roll-${roll.n}`,
    number: `#${roll.n}`,
    purpose: rollPurposeLabelOf(roll.purpose),
    value: String(roll.value),
    result: roll.result,
  }));
}

export function logPageModelOf(input: {
  readonly frame: CampaignFrame;
  readonly state: EndeavorLogState;
  readonly glyphs: { readonly back: HintGlyph | null };
}): EndeavorLogPageModel {
  const { frame, state, glyphs } = input;
  const run = state.run;
  const lang = artLanguageNow();
  const events = run ? eventsOf(run, lang) : [];
  const rolls = run ? rollsOf(run) : [];
  return {
    phone: frame.phone,
    topBar: {
      backLabel: frame.phone ? "◂" : t("endeavor.log.back"),
      backName: t("endeavor.log.backName"),
      title: t("endeavor.log.title"),
      right: run ? runDateLabel(run.createdAt, lang) : "",
      backGlyph: glyphs.back,
    },
    runName: run?.name ?? "",
    eventsHeading: t("endeavor.log.eventsHeading"),
    events,
    eventsEmpty: run && events.length === 0 ? t("endeavor.log.eventsEmpty") : null,
    rollsHeading: t("endeavor.log.rollsHeading"),
    rolls,
    rollsEmpty: run && rolls.length === 0 ? t("endeavor.log.rollsEmpty") : null,
    failed: state.failure
      ? {
          message: state.failure === "missing" ? t("endeavor.hub.notFound") : t("endeavor.hub.loadFailed"),
          backLabel: t("endeavor.log.backToHub"),
        }
      : null,
    loading: state.loading,
    reading: t("endeavor.log.reading"),
  };
}
