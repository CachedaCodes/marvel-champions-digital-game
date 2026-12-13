/**
 * Selling an owned Asset back to the Supply (rulebook v2.2, printed p. 10): Basic cards are worth 50 XP each and every
 * coloured Aspect 100 XP, "regardless of rarity tier". The copy returns to its own bucket, which is why only a copy that
 * came out of the Supply can be sold at all: a starter-package or Shawarma copy was never in one (ADR 0003).
 *
 * The sale is a decision, not a draw: unlike a Loot Drop it never touches the run's stream. Selling from the deck is a
 * deck change, so it runs the same validation an equip does and is refused with that rule's own sentence.
 */
import { PLAYABLE_CARDS } from "@mc/content";
import { ASSET_POOL_ENTRIES, type PoolEntry } from "../data/assetPool.js";
import type { AgentId, EndeavorAgent, EndeavorRun, OwnedAsset } from "../run/types.js";
import { deckOf, indexOfOwnedAsset, validateRunDeck } from "./deck.js";
import { withEvent } from "./events.js";
import { loadoutOf } from "./mastery.js";
import { returnToBucket } from "./pool.js";
import type { EndeavorProblem, SellProblemCode } from "./problems.js";

/** What one sale pays (printed p. 10): a Basic card 50 XP, every other Aspect 100 XP, never by Card Tier. */
export const SELL_XP_BASIC = 50;
export const SELL_XP_COLOR = 100;

/** One bucket's price: Basic 50, every other Aspect 100. */
export const sellValueOf = (entry: PoolEntry): number => (entry.aspect === "basic" ? SELL_XP_BASIC : SELL_XP_COLOR);

/** Every card's own bucket, by id: the catalogue's data test asserts one bucket per card. */
const ENTRY_BY_CARD: ReadonlyMap<string, PoolEntry> = new Map(
  ASSET_POOL_ENTRIES.map((entry) => [String(entry.cardId), entry]),
);

/** The Supply entry an owned copy belongs to; null when no bucket holds the card. */
export const supplyEntryOf = (asset: Pick<OwnedAsset, "cardId">): PoolEntry | null =>
  ENTRY_BY_CARD.get(String(asset.cardId)) ?? null;

/** What selling one Asset would pay, or null when it has no bucket to return to (a package or Shawarma copy). */
export function sellPriceOf(asset: OwnedAsset): number | null {
  if (asset.source !== "pool" && asset.source !== "loot") return null;
  const entry = supplyEntryOf(asset);
  return entry === null ? null : sellValueOf(entry);
}

export type SellOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<SellProblemCode>[] };

const refuse = (code: SellProblemCode, message: string): SellOutcome => ({
  ok: false,
  problems: [{ code, message }],
});

const agentLabel = (agent: EndeavorAgent): string => (agent.id === "A1" ? "Agent 1" : "Agent 2");

const without = (assets: readonly OwnedAsset[], index: number): readonly OwnedAsset[] =>
  assets.filter((_asset, at) => at !== index);

/**
 * Sells one owned Asset: the copy leaves the list it was in, its bucket gains it back, the Agent gains the XP, and one
 * `sell` event records it. A refused sale writes nothing — no XP, no pool copy, no event.
 */
export function sellAsset(run: EndeavorRun, agentId: AgentId, asset: OwnedAsset, at: string): SellOutcome {
  const index = run.agents.findIndex((agent) => agent.id === agentId);
  if (index < 0) throw new Error(`unreachable: ${agentId} is not seated in this run`);
  const agent = run.agents[index]!;

  const inDeck = indexOfOwnedAsset(agent.deckAssets, asset);
  const inGeneral = inDeck < 0 ? indexOfOwnedAsset(agent.generalAssets, asset) : -1;
  const entry = supplyEntryOf(asset);
  const name = entry?.printedName ?? String(asset.cardId);
  if (inDeck < 0 && inGeneral < 0) {
    return refuse("asset_not_owned", `${name} is not one of ${agentLabel(agent)}'s Assets.`);
  }
  if (asset.source !== "pool" && asset.source !== "loot") {
    return refuse(
      "asset_not_sellable",
      asset.source === "package"
        ? "A starter-package card is not part of the Supply and cannot be sold."
        : asset.source === "clearance"
          ? "A Clearance card came from the set-aside deck, not the Supply, and cannot be sold."
          : "Shawarma is a reward card, not part of the Supply, and cannot be sold.",
    );
  }
  if (entry === null) {
    return refuse(
      "asset_not_in_catalogue",
      `The catalogue holds no Supply bucket for ${String(asset.cardId)}, so the copy cannot be returned.`,
    );
  }

  const xp = sellValueOf(entry);
  const next: EndeavorAgent = {
    ...agent,
    deckAssets: inDeck >= 0 ? without(agent.deckAssets, inDeck) : agent.deckAssets,
    generalAssets: inGeneral >= 0 ? without(agent.generalAssets, inGeneral) : agent.generalAssets,
    xp: agent.xp + xp,
  };
  // The stored deck is rebuilt with the Agent's Mastery loadout as its cache (ticket 23), so the sale's deck
  // keeps the equipped cards the loadout derives — they were never Assets this sale could reach.
  const loadout = loadoutOf(run, agentId);
  const sold: EndeavorAgent = { ...next, deck: deckOf(next, PLAYABLE_CARDS, loadout) };
  // Selling from the deck changes it; from General Assets there is no deck change to judge.
  if (inDeck >= 0) {
    const verdict = validateRunDeck(sold, PLAYABLE_CARDS, loadout);
    if (!verdict.ok) return { ok: false, problems: verdict.problems };
  }

  const history = withEvent(run.history, {
    at,
    kind: "sell",
    agent: agentId,
    result: `${agentLabel(agent)} sold ${entry.printedName} for ${xp} XP.`,
    detail: { cardId: asset.cardId, cardTier: asset.cardTier, source: asset.source, xp },
  });
  const agents = run.agents.map((current, seat) => (seat === index ? sold : current)) as [EndeavorAgent, EndeavorAgent];
  return {
    ok: true,
    run: {
      ...run,
      agents,
      shared: { ...run.shared, assetPool: returnToBucket(run.shared.assetPool, entry) },
      history,
    },
  };
}
