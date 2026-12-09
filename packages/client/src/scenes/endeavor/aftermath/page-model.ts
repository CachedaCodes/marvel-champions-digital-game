/**
 * The Aftermath's page model: the settled Encounter, both Agents' XP around it, one line per source the draft produced,
 * and the six drops with the one the Agent must answer next.
 *
 * The record is the authority. `aftermathOf` reads the Settlement draft and projects the XP the commit will grant;
 * `openBucketOf` is the same pure projection the rules use, so the cards the page offers and the card the package
 * accepts cannot disagree. Opening the screen draws nothing and writes nothing.
 */
import type { AnyCard } from "@mc/content";
import {
  ASSET_POOL_ENTRIES,
  POOL_ASPECTS,
  aftermathOf,
  canCommitByCompensation,
  compensationOf,
  copiesLeftInDraft,
  openBucketOf,
  type AftermathLine,
  type EndeavorAftermath,
  type EndeavorRun,
  type PoolAspect,
  type SettlementDrop,
} from "@mc/endeavor";
import type { HintGlyph, PictureSource } from "@mc/ui";
import { artFor } from "../../../art/art-source.js";
import { currentCardsById } from "../../../content/pool.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import {
  aftermathCardTierLabelOf,
  aftermathDropStateLabelOf,
  aftermathRewardLabelOf,
  aftermathSourceLabelOf,
} from "../../../view/endeavor-aftermath-model.js";
import { currentAgentLabelOf } from "../../../view/endeavor-hub-model.js";
import { encounterNameOf } from "../../../view/endeavor-map-model.js";
import { runDateLabel } from "../../../view/endeavor-shelf-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import type {
  EndeavorAftermathAgentModel,
  EndeavorAftermathBucketCardModel,
  EndeavorAftermathDropModel,
  EndeavorAftermathLineModel,
  EndeavorAftermathPageModel,
} from "../../../views/endeavor/mc-endeavor-aftermath-page/mc-endeavor-aftermath-page.types.js";

/** What the Aftermath holds while its screen is open. */
export interface EndeavorAftermathState {
  run: EndeavorRun | null;
  loading: boolean;
  /** Why there is nothing to settle: the run is gone (`missing`), the read failed (`unreadable`), or it holds no draft
   * (`settled`). */
  failure: "missing" | "unreadable" | "settled" | null;
  /** A drop or the commit is being saved: a second press must not act on the same read. */
  busy: boolean;
  error: string | null;
}

/** A new Aftermath visit: nothing read, nothing pending. */
export function aftermathStateFor(): EndeavorAftermathState {
  return { run: null, loading: true, failure: null, busy: false, error: null };
}

const cardOf = (cardId: unknown): AnyCard | undefined => currentCardsById().get(String(cardId));

/** A card's name: the app's, then page 14's printed spelling, then the bare id, so a line is never blank. */
function cardNameOf(cardId: unknown): string {
  const card = cardOf(cardId);
  if (card) return cardDisplayName(card);
  const printed = ASSET_POOL_ENTRIES.find((entry) => String(entry.cardId) === String(cardId));
  return printed?.printedName ?? String(cardId);
}

function cardPictureOf(leases: PictureLeases, card: AnyCard | undefined): PictureSource | null {
  if (!card) return null;
  const held = leases.image(artFor(card, { kind: "front" }));
  return { src: held.src, missing: t("inspect.noScan"), ...(held.retry !== undefined ? { retry: held.retry } : {}) };
}

const aspectLabelOf = (aspect: PoolAspect): string => t(`aspect.${aspect}`);

/** One structured line, worded by its source. The page never decides a rule, only words the package's answer. */
function lineModelOf(line: AftermathLine): EndeavorAftermathLineModel {
  const agent = line.agent === "shared" ? "" : currentAgentLabelOf(line.agent);
  switch (line.source) {
    case "dz":
      return {
        source: line.source,
        label: aftermathSourceLabelOf(line.source),
        agent,
        description: t("endeavor.aftermath.source.dz"),
        amount: t("endeavor.aftermath.amount", { xp: line.amount }),
        cardId: null,
      };
    case "loot":
      return {
        source: line.source,
        label: aftermathSourceLabelOf(line.source),
        agent,
        description: t("endeavor.aftermath.lineLoot", {
          card: cardNameOf(line.cardId),
          aspect: aspectLabelOf(line.aspect ?? "basic"),
          tier: aftermathCardTierLabelOf(line.cardTier ?? null),
        }),
        amount: "",
        cardId: line.cardId === undefined ? null : String(line.cardId),
      };
    case "shawarma":
      return {
        source: line.source,
        label: aftermathSourceLabelOf(line.source),
        agent,
        description: t("endeavor.aftermath.lineShawarma"),
        amount: "",
        cardId: line.cardId === undefined ? null : String(line.cardId),
      };
    case "nothing":
      return {
        source: line.source,
        label: aftermathSourceLabelOf(line.source),
        agent,
        description: t("endeavor.aftermath.lineNothing"),
        amount: "",
        cardId: null,
      };
    case "compensation":
      return {
        source: line.source,
        label: aftermathSourceLabelOf(line.source),
        agent,
        description: t("endeavor.aftermath.lineCompensation", { xp: line.amount }),
        amount: t("endeavor.aftermath.amount", { xp: line.amount }),
        cardId: null,
      };
  }
}

/** What a resolved drop came to, in the page's words. */
function dropOutcomeOf(drop: SettlementDrop): string | null {
  if (drop.state !== "resolved") return null;
  if (drop.pick) {
    return t("endeavor.aftermath.lineLoot", {
      card: cardNameOf(drop.pick.cardId),
      aspect: aspectLabelOf(drop.aspect ?? "basic"),
      tier: aftermathCardTierLabelOf(drop.pick.cardTier),
    });
  }
  if (drop.shawarma) return t("endeavor.aftermath.lineShawarma");
  if (drop.compensation !== undefined) return t("endeavor.aftermath.lineCompensation", { xp: drop.compensation });
  return t("endeavor.aftermath.lineNothing");
}

/** The cards of a card drop's open bucket, with the copies this draft may still draw. */
function bucketOf(run: EndeavorRun, drop: SettlementDrop, leases: PictureLeases): EndeavorAftermathDropModel["bucket"] {
  if (drop.state !== "card") return null;
  const bucket = openBucketOf(run, drop.n);
  if (!bucket) return null;
  const cards: EndeavorAftermathBucketCardModel[] = bucket.entries.map((entry) => {
    const card = cardOf(entry.cardId);
    return {
      cardId: String(entry.cardId),
      name: card ? cardDisplayName(card) : entry.printedName,
      tierLabel: aftermathCardTierLabelOf(bucket.tier),
      remaining: copiesLeftInDraft(run, drop.n, entry),
      picture: cardPictureOf(leases, card),
    };
  });
  return {
    heading: t("endeavor.aftermath.bucketHeading", {
      aspect: aspectLabelOf(drop.aspect ?? "basic"),
      tier: aftermathCardTierLabelOf(bucket.tier),
    }),
    cards,
  };
}

function dropModelOf(
  run: EndeavorRun,
  drop: SettlementDrop,
  current: boolean,
  leases: PictureLeases,
): EndeavorAftermathDropModel {
  const bucket = current ? bucketOf(run, drop, leases) : null;
  return {
    n: drop.n,
    title: t("endeavor.aftermath.dropTitle", {
      n: drop.n,
      agent: currentAgentLabelOf(drop.agent),
      lootTier: drop.lootTier,
    }),
    reward: aftermathRewardLabelOf(drop.reward),
    state: drop.state,
    stateLabel: aftermathDropStateLabelOf(drop.state),
    outcome: dropOutcomeOf(drop),
    current,
    aspects:
      current && drop.state === "aspect"
        ? POOL_ASPECTS.map((aspect) => ({ id: aspect, label: aspectLabelOf(aspect) }))
        : null,
    bucket,
    emptyChain:
      current && drop.state === "card" && bucket === null
        ? t("endeavor.aftermath.emptyChain", { xp: compensationOf(drop.reward) })
        : null,
  };
}

function agentsOf(aftermath: EndeavorAftermath): readonly EndeavorAftermathAgentModel[] {
  return aftermath.agents.map((agent) => ({
    agent: agent.id,
    title: currentAgentLabelOf(agent.id),
    xp: t("endeavor.aftermath.xpLine", {
      before: agent.xpBefore,
      after: agent.xpAfter,
      gained: agent.xpGained,
    }),
  }));
}

/** The whole page. */
export function aftermathPageModelOf(input: {
  readonly frame: CampaignFrame;
  readonly state: EndeavorAftermathState;
  readonly leases: PictureLeases;
  readonly glyph: HintGlyph | null;
}): EndeavorAftermathPageModel {
  const { frame, state, leases, glyph } = input;
  const run = state.run;
  const aftermath = run ? aftermathOf(run) : null;
  // A draft whose only unresolved drops are drained chains has nothing left to choose: leaving resolves them.
  const leaveBlocked = aftermath ? aftermath.nextDrop !== null && !(run && canCommitByCompensation(run)) : true;
  const failed = state.failure
    ? {
        message: t(
          state.failure === "missing"
            ? "endeavor.aftermath.notFound"
            : state.failure === "unreadable"
              ? "endeavor.aftermath.loadFailed"
              : "endeavor.aftermath.nothingPending",
        ),
        backLabel: t("endeavor.aftermath.backToHub"),
      }
    : null;

  return {
    phone: frame.phone,
    topBar: {
      backLabel: frame.phone ? "◂" : t("endeavor.aftermath.back"),
      backName: t("endeavor.aftermath.title"),
      title: t("endeavor.aftermath.title"),
      right: run ? runDateLabel(run.createdAt) : "",
      backGlyph: glyph,
    },
    intro: t("endeavor.aftermath.intro"),
    encounterHeading: t("endeavor.aftermath.encounterHeading"),
    encounter: aftermath
      ? {
          name: encounterNameOf(aftermath.scenarioId),
          line: t("endeavor.aftermath.encounterLine", {
            reality: String(aftermath.reality).padStart(2, "0"),
            dz: aftermath.dz,
            attempt: aftermath.attempt,
          }),
          difficulty: t(`endeavor.difficulty.${aftermath.difficulty}`),
          seed: t("endeavor.aftermath.seed", { seed: aftermath.seed }),
          rolls: aftermath.rolls
            ? t("endeavor.aftermath.rolls", { from: aftermath.rolls.from, to: aftermath.rolls.to })
            : null,
          clearedLabel: aftermath.cleared ? t("endeavor.aftermath.cleared") : null,
        }
      : { name: "", line: "", difficulty: "", seed: "", rolls: null, clearedLabel: null },
    agentsHeading: t("endeavor.aftermath.agentsHeading"),
    agents: aftermath ? agentsOf(aftermath) : [],
    linesHeading: t("endeavor.aftermath.linesHeading"),
    lines: aftermath ? aftermath.lines.map((line) => lineModelOf(line)) : [],
    dropsHeading: t("endeavor.aftermath.dropsHeading"),
    drops: aftermath
      ? aftermath.drops.map((drop) => dropModelOf(run!, drop, aftermath.nextDrop === drop.n, leases))
      : [],
    progress: aftermath
      ? t("endeavor.aftermath.progress", { resolved: aftermath.resolved, total: aftermath.total })
      : "",
    leave: {
      label: t("endeavor.aftermath.leave"),
      enabled: aftermath !== null && !leaveBlocked && !state.busy,
      reason: aftermath !== null && leaveBlocked ? t("endeavor.aftermath.leaveBlocked") : null,
      busy: state.busy,
    },
    error: state.error,
    failed,
    loading: state.loading,
    reading: t("endeavor.aftermath.loading"),
  };
}
