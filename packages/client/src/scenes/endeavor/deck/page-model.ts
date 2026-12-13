/**
 * One Agent's deck as the deck screen shows it: the identity set and the owned Assets in the deck, the Agent's General
 * Assets, the Mastery loadout over the whole shared Mastery deck, a live counted size and one legality line.
 *
 * The run record is the authority for all of it. A row's action is enabled or refused by *running the real move* on a
 * throwaway copy — `equipAsset` / `unequipAsset` and the Mastery take/equip/unequip are pure and return the run they
 * would write — so the reason a button is dimmed is always the reason the write would give, never a second rule here.
 */
import { PLAYABLE_CARDS, type AnyCard } from "@mc/content";
import {
  countedCardsOf,
  equipAsset,
  equipMasteryCard,
  loadoutCostOf,
  loadoutOf,
  masteryDeckOf,
  masteryStateOf,
  masteryUnitsOf,
  sellAsset,
  sellPriceOf,
  signatureCardsOf,
  takeMasteryCard,
  unequipAsset,
  unequipMasteryCard,
  validateRunDeck,
  type AgentId,
  type AssetSource,
  type CardTier,
  type EndeavorAgent,
  type EndeavorRun,
  type OwnedAsset,
} from "@mc/endeavor";
import type { HintGlyph, PictureSource } from "@mc/ui";
import { artFor } from "../../../art/art-source.js";
import { currentCardsById } from "../../../content/pool.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import type { MessageKey } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { runDateLabel } from "../../../view/endeavor-shelf-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import type {
  EndeavorDeckAgentModel,
  EndeavorDeckConfirmModel,
  EndeavorDeckMasteryRowModel,
  EndeavorDeckPageModel,
  EndeavorDeckRowModel,
  EndeavorDeckSellModel,
  EndeavorDeckTabModel,
} from "../../../views/endeavor/mc-endeavor-deck-page/mc-endeavor-deck-page.types.js";

/** What the deck screen holds while it is open: the run, the Agent whose tab is up, the sale awaiting its answer, and the
 * one error line. */
export interface EndeavorDeckState {
  run: EndeavorRun | null;
  /** The Agent whose tab is selected; A1 until the page says otherwise. */
  agent: AgentId;
  /** The Asset a pressed row would sell, waiting for its confirmation; null when no sale is pending. */
  pendingSell: OwnedAsset | null;
  loading: boolean;
  /** Why there is no run to show: gone (`missing`) or the read failed (`unreadable`); null while there is one. */
  failure: "missing" | "unreadable" | null;
  error: string | null;
}

/** A new deck screen's state: nothing read, the first Agent's deck, and no pending sale. */
export function deckStateFor(): EndeavorDeckState {
  return { run: null, agent: "A1", pendingSell: null, loading: true, failure: null, error: null };
}

const agentNumberOf = (agent: AgentId): number => (agent === "A1" ? 1 : 2);

/** The row key of an owned Asset: its bucket (or its package) and the card, which is its identity. */
const groupKeyOf = (asset: OwnedAsset): string => `${String(asset.cardId)}:${asset.cardTier ?? "-"}:${asset.source}`;

/** Copies of one Asset, so a line reads "Haymaker ×3" while the deck still holds three separate Assets. */
function grouped(assets: readonly OwnedAsset[]): readonly { readonly asset: OwnedAsset; readonly quantity: number }[] {
  const groups = new Map<string, { asset: OwnedAsset; quantity: number }>();
  for (const asset of assets) {
    const key = groupKeyOf(asset);
    const group = groups.get(key);
    groups.set(key, { asset: group?.asset ?? asset, quantity: (group?.quantity ?? 0) + 1 });
  }
  return [...groups.values()];
}

const cardOf = (cardId: string): AnyCard | undefined => currentCardsById().get(cardId);

const cardNameOf = (cardId: string): string => {
  const card = cardOf(cardId);
  return card ? cardDisplayName(card) : cardId;
};

function pictureOf(leases: PictureLeases, card: AnyCard | undefined): PictureSource | null {
  if (!card) return null;
  const held = leases.image(artFor(card, { kind: "front" }));
  return { src: held.src, missing: t("inspect.noScan"), ...(held.retry !== undefined ? { retry: held.retry } : {}) };
}

/** "Package card", "Clearance card", or "Basic · Tier C": where the copy came from, and where it belongs. */
function noteOf(asset: OwnedAsset): string {
  if (asset.source === "package") return t("endeavor.deck.package");
  if (asset.source === "clearance") return t("endeavor.deck.clearance");
  const card = cardOf(String(asset.cardId));
  const aspect = card !== undefined && "aspect" in card && typeof card.aspect === "string" ? card.aspect : "";
  return t("endeavor.deck.pool", {
    aspect: aspect === "" ? "—" : t(`aspect.${aspect}` as MessageKey),
    tier: asset.cardTier ?? "—",
  });
}

/** Why a move would be refused, or null when it would go through: the package's own answer, never a copy of its rules.
 * The `at` is empty because the run the trial builds is thrown away: it exists only to read the refusal. */
function refusalOf(
  run: EndeavorRun,
  agent: EndeavorAgent,
  asset: OwnedAsset,
  move: "equip" | "unequip",
): string | null {
  const outcome = move === "equip" ? equipAsset(run, agent.id, asset, "") : unequipAsset(run, agent.id, asset, "");
  return outcome.ok ? null : (outcome.problems[0]?.message ?? t("endeavor.deck.saveFailed"));
}

/** One row's sale: the price from `sellPriceOf` and the package's own refusal, with no rule restated here. */
function sellOf(run: EndeavorRun, agent: EndeavorAgent, asset: OwnedAsset): EndeavorDeckSellModel {
  const xp = sellPriceOf(asset);
  const outcome = sellAsset(run, agent.id, asset, "");
  return {
    label: xp === null ? t("endeavor.deck.sellPlain") : t("endeavor.deck.sell", { xp }),
    disabled: outcome.ok ? null : (outcome.problems[0]?.message ?? t("endeavor.deck.saveFailed")),
  };
}

function deckRowsOf(run: EndeavorRun, agent: EndeavorAgent, leases: PictureLeases): readonly EndeavorDeckRowModel[] {
  const identityRows = signatureCardsOf(agent.identityCardId).map((entry) => {
    const id = String(entry.cardId);
    return {
      key: `identity:${id}`,
      cardId: id,
      name: cardNameOf(id),
      quantity: entry.quantity,
      picture: pictureOf(leases, cardOf(id)),
      note: t("endeavor.deck.signature"),
      asset: null,
      // The identity set never leaves the deck, so its row has no action at all rather than a dimmed one.
      action: null,
      sell: null,
    };
  });
  const ownedRows = grouped(agent.deckAssets).map(({ asset, quantity }) => ({
    key: `deck:${groupKeyOf(asset)}`,
    cardId: String(asset.cardId),
    name: cardNameOf(String(asset.cardId)),
    quantity,
    picture: pictureOf(leases, cardOf(String(asset.cardId))),
    note: noteOf(asset),
    asset: { cardTier: asset.cardTier, source: asset.source },
    action: {
      label: t("endeavor.deck.unequip"),
      move: "unequip" as const,
      disabled: refusalOf(run, agent, asset, "unequip"),
    },
    sell: sellOf(run, agent, asset),
  }));
  return [...identityRows, ...ownedRows];
}

function generalRowsOf(run: EndeavorRun, agent: EndeavorAgent, leases: PictureLeases): readonly EndeavorDeckRowModel[] {
  return grouped(agent.generalAssets).map(({ asset, quantity }) => ({
    key: `general:${groupKeyOf(asset)}`,
    cardId: String(asset.cardId),
    name: cardNameOf(String(asset.cardId)),
    quantity,
    picture: pictureOf(leases, cardOf(String(asset.cardId))),
    note: noteOf(asset),
    asset: { cardTier: asset.cardTier, source: asset.source },
    action: {
      label: t("endeavor.deck.equip"),
      move: "equip" as const,
      disabled: refusalOf(run, agent, asset, "equip"),
    },
    sell: sellOf(run, agent, asset),
  }));
}

/**
 * Every card of the Mastery deck as this Agent stands with it: equipped (unequip), possessed by this Agent
 * (equip, gated by the Units), still in the shared deck (take, free), or possessed by the other Agent (take
 * refused). Each press runs the package's real move on a throwaway copy, so the dimmed reason is the write's own.
 */
function masteryRowsOf(
  run: EndeavorRun,
  agent: EndeavorAgent,
  leases: PictureLeases,
): readonly EndeavorDeckMasteryRowModel[] {
  const state = masteryStateOf(run);
  const otherId: AgentId = agent.id === "A1" ? "A2" : "A1";
  const possessed = state.possessedByAgent[agent.id];
  const loadout = state.loadoutByAgent[agent.id];
  const heldByOther = state.possessedByAgent[otherId];
  return masteryDeckOf().map((entry) => {
    const id = String(entry.cardId);
    const equipped = loadout.some((held) => String(held) === id);
    const mine = possessed.some((held) => String(held) === id);
    const theirs = heldByOther.some((held) => String(held) === id);
    const move = equipped ? "unequip-mastery" : mine ? "equip-mastery" : "take-mastery";
    const label =
      move === "unequip-mastery"
        ? t("endeavor.deck.unequip")
        : move === "equip-mastery"
          ? t("endeavor.deck.equip")
          : t("endeavor.deck.takeMastery");
    const outcome =
      move === "take-mastery"
        ? takeMasteryCard(run, agent.id, entry.cardId, "")
        : move === "equip-mastery"
          ? equipMasteryCard(run, agent.id, entry.cardId, "")
          : unequipMasteryCard(run, agent.id, entry.cardId, "");
    return {
      key: `mastery:${id}`,
      cardId: id,
      name: cardNameOf(id),
      unitCost: entry.unitCost,
      picture: pictureOf(leases, cardOf(id)),
      note: t("endeavor.deck.masteryCost", { cost: entry.unitCost }),
      state: equipped ? "equipped" : mine ? "possessed" : theirs ? "other-agent" : "available",
      action: {
        label,
        move,
        disabled: outcome.ok ? null : (outcome.problems[0]?.message ?? t("endeavor.deck.saveFailed")),
      },
    };
  });
}

function agentModelOf(run: EndeavorRun, agent: EndeavorAgent, leases: PictureLeases): EndeavorDeckAgentModel {
  const loadout = loadoutOf(run, agent.id);
  const verdict = validateRunDeck(agent, PLAYABLE_CARDS, loadout);
  const deck = deckRowsOf(run, agent, leases);
  const general = generalRowsOf(run, agent, leases);
  return {
    agent: agent.id,
    title: t("endeavor.suitUp.agent", { number: agentNumberOf(agent.id) }),
    heroName: cardNameOf(String(agent.identityCardId)),
    aspect: t(`aspect.${agent.startingAspect}`),
    size: t("endeavor.deck.size", { count: countedCardsOf(agent.deck) }),
    legal: verdict.ok,
    legality: verdict.ok ? t("endeavor.deck.legal") : (verdict.problems[0]?.message ?? t("endeavor.deck.saveFailed")),
    deckHeading: t("endeavor.deck.deckHeading"),
    generalHeading: t("endeavor.deck.generalHeading"),
    deck,
    general,
    deckEmpty: deck.length === 0 ? t("endeavor.deck.deckEmpty") : null,
    generalEmpty: general.length === 0 ? t("endeavor.deck.generalEmpty") : null,
    masteryHeading: t("endeavor.deck.masteryHeading"),
    masteryCapacity: t("endeavor.deck.masteryCapacity", {
      used: loadoutCostOf(run, agent.id),
      units: masteryUnitsOf(run, agent.id),
    }),
    mastery: masteryRowsOf(run, agent, leases),
  };
}

export function deckPageModelOf(input: {
  readonly frame: CampaignFrame;
  readonly state: EndeavorDeckState;
  readonly leases: PictureLeases;
  readonly glyphs: { readonly back: HintGlyph | null };
}): EndeavorDeckPageModel {
  const { frame, state, leases, glyphs } = input;
  const run = state.run;
  const selected = run?.agents.find((agent) => agent.id === state.agent) ?? run?.agents[0];
  const pending = state.pendingSell;
  const confirm: EndeavorDeckConfirmModel | null = pending
    ? {
        question: t("endeavor.deck.sellQuestion", {
          name: cardNameOf(String(pending.cardId)),
          xp: sellPriceOf(pending) ?? 0,
        }),
        sellLabel: t("endeavor.deck.sellConfirm"),
        keepLabel: t("endeavor.deck.sellKeep"),
      }
    : null;
  const tabs: readonly EndeavorDeckTabModel[] = (run?.agents ?? []).map((agent) => ({
    agent: agent.id,
    title: t("endeavor.deck.tab", { number: agentNumberOf(agent.id) }),
    heroName: cardNameOf(String(agent.identityCardId)),
    selected: agent.id === selected?.id,
  }));
  return {
    phone: frame.phone,
    topBar: {
      backLabel: frame.phone ? "◂" : t("endeavor.deck.back"),
      backName: t("endeavor.deck.backName"),
      title: t("endeavor.deck.title"),
      right: run ? runDateLabel(run.createdAt) : "",
      backGlyph: glyphs.back,
    },
    runName: run?.name ?? "",
    tabs,
    agent: run && selected ? agentModelOf(run, selected, leases) : null,
    confirm,
    error: state.error,
    failed: state.failure
      ? {
          message: state.failure === "missing" ? t("endeavor.hub.notFound") : t("endeavor.hub.loadFailed"),
          backLabel: t("endeavor.deck.backToHub"),
        }
      : null,
    loading: state.loading,
    reading: t("endeavor.deck.reading"),
  };
}

/** One row's `AssetSource` and tier, as the page's typed event carries them back. */
export interface DeckAssetRef {
  readonly cardId: string;
  readonly cardTier: CardTier | null;
  readonly source: AssetSource;
}
