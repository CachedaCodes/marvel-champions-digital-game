/**
 * The Endeavor run record: the persistent state of one campaign, and the only thing a run stores.
 *
 * One record holds both Agents and (from ticket 03 on) the state they share. It is plain serializable data — no
 * functions, no class instances — so a run travels through IndexedDB, a save file and device sync unchanged.
 */
import type { CardId, DeckContents } from "@mc/content";
import type { RngState } from "@mc/engine";
import type { BucketKey, CardTier, PoolAspect } from "../data/assetPool.js";
import type { ClearanceRank, Specialization } from "../data/clearance.js";
import type { EndeavorDifficulty, InfluenceTier, LootTier, RealityNumber } from "../data/realities.js";
import type { ModularTier } from "../data/modularSets.js";
import type { AssetPool } from "../rules/pool.js";
import type { LmdCall } from "../data/lmd.js";
import type { StartingAspect } from "../data/starterPackages.js";

/**
 * The record's shape version, bumped when a field changes meaning. Runs are disposable in this fork: a run written by
 * another version of the mode is deleted, not migrated (owner decision, 2026-12-08). Version 2 (ticket 03) added
 * `shared`: the Asset Pool, the shop, the run's random state and its roll log. Version 3 (ticket 04) gave an owned
 * Asset its source and a nullable Card Tier, gave an Agent its `deckAssets` and the run its `history` of decisions.
 * Version 4 (ticket 05) added `activeAttempt`: the launched Encounter the run is waiting on, and the history event that
 * put it there. Version 5 (ticket 06) added the settlement draft (`pendingSettlement`) and the run's finite Shawarma
 * supply. Version 6 (ticket 07) added the held SHIELD Tech card and the loss streak to each Agent, the run's owed
 * debrief, the settlement's own outcome and XP lines, and the `undo` history event. Version 7 (ticket 08) added each
 * Agent's H.E.R.O. document, the shared influence decks and Candidate Pool, and the settlement's influence awards.
 * Version 8 (ticket 14) added the launched Encounter's seated heroes. Ticket 19's `research-and-development` history
 * event and ticket 20's `clearance-claim`/`clearance-specialization` events join at the same schema: no stored field
 * changes shape, Clearance state is derived from its events and stored nowhere else, and a record written before them
 * simply holds no such events (record validation reads only the schema and mode versions, so an older record stays readable).
 * Ticket 21's `achievement` payment events and the settlement's additive achievement fields join the same way: progress
 * is derived from the record and stored nowhere else, Loot Drop queue included, so an older record stays readable.
 * Ticket 22's `leaves` (the settlement draft's, its detail's and its achievement payment's) join the same way: additive
 * optional fields only, verified against this validation (schema and mode versions alone), so no bump. Ticket 23's
 * `mastery-take`/`mastery-equip`/`mastery-unequip` events join at the same schema for the same reason: possession and
 * each Agent's loadout are derived from the history, and the stored deck is only their cache, so a record written
 * before them holds no such events and reads as an untouched Mastery deck.
 */
export const ENDEAVOR_RECORD_SCHEMA = 8;

/**
 * The version of the mode's own data (tiers, packages, the pool). Stored so a later build can tell a run written
 * against different data apart. A run whose version differs is deleted rather than migrated.
 *
 * Ticket 04 does not move it: the catalogue, the packages and the Hero Tiers are unchanged, and only the record's shape
 * moved (schema 2 → 3). Version "2" is the catalogue ticket 03 stocked, whatever shape the record carrying it has.
 * Version "3" (ticket 08) changes the mode's data: the Hero Tier table now covers every hero deck, which changes the
 * influence decks a Suit-Up stocks.
 */
export const ENDEAVOR_MODE_VERSION = "3";

/** Which of the two Agents a value belongs to. */
export type AgentId = "A1" | "A2";

/** The index an Agent's value occupies in a two-entry tuple: Agent 1 is 0, Agent 2 is 1. */
export const seatIndexOf = (agent: AgentId): 0 | 1 => (agent === "A1" ? 0 : 1);

/**
 * Where an Agent's copy of a card came from. A pool Asset names the bucket it was taken from; a package card was dealt
 * with the starter package, so no bucket ever held it and it must never be returned to one. A looted card came out of a
 * pool bucket as a Loot Drop's pick (and does return to one if sold); a Shawarma copy is the special reward card, which
 * no bucket holds. A Clearance card is the set-aside copy a rank granted (ticket 20): like a package copy it was never
 * in a bucket — the pool page's quantities are already post-set-aside — so it is never sold back either.
 */
export type AssetSource = "package" | "pool" | "loot" | "shawarma" | "clearance";

/**
 * What one Loot Drop's D6 came to (printed p. 5): nothing, a Tier-C Basic card, a Tier B/A/S card roll, or Shawarma.
 */
export type RewardType = "nothing" | "tier-c-basic" | "tier-b-roll" | "tier-a-roll" | "tier-s-roll" | "shawarma";

/**
 * One Asset an Agent owns. Its identity is the pair `(cardId, cardTier, source)`: the same card may sit in two Card Tiers
 * as two independent Assets (`Spider-Man` prints as Basic A and Justice A), and the pool's printing and the package's copy
 * of a title are two separate cards an Agent may own at once. The bucket's Aspect is not stored: every card id appears in
 * exactly one catalogue bucket (asserted by the data test), so the pool entry supplies it.
 */
export interface OwnedAsset {
  readonly cardId: CardId;
  /** The bucket's Card Tier; null for a package card, which no bucket holds. */
  readonly cardTier: CardTier | null;
  /** Where the Asset came from: this is what keeps a package card out of the pool's counts. */
  readonly source: AssetSource;
}

/** One entry of a run's roll log: every mode roll is recorded, so the run can be replayed and a bad roll reported. */
export interface Roll {
  /** 1-based position in the run's log, in the order the rolls happened. */
  readonly n: number;
  /** What the roll was for, machine-readable: `restock:aspect:A`, `restock:offer:S`. */
  readonly purpose: string;
  /** The number the draw produced: a die face, or the position a weighted draw picked. */
  readonly value: number;
  /** What the roll decided, in one line a provenance screen can show. */
  readonly result: string;
}

/** The three Card Tiers the Helicarrier sells, and the only tiers a shop space can be. */
export type ShopTier = "B" | "A" | "S";

/**
 * One Helicarrier shop space. It is always in exactly one of five states: not restocked yet, waiting for the Agent to
 * answer a rolled 6 (`unresolved`), holding an offer, `sold` — its Asset was bought and the space stays sold until the
 * next Restock — or `empty`, the Aspect is known but no copy was left anywhere down the fallback chain, which the rules
 * leave unsold rather than compensated.
 *
 * An offer keeps **both** tiers: `tier` is the space (what a purchase costs), `cardTier` is the tier the card actually
 * came from. They differ whenever the chain fell (an S space selling an A card), and the pool bucket — and an
 * `OwnedAsset` — is keyed by the card's own tier, never the space's.
 */
export type ShopSpace =
  | { readonly tier: ShopTier; readonly state: "unrestocked" }
  | { readonly tier: ShopTier; readonly state: "unresolved" }
  | {
      readonly tier: ShopTier;
      readonly state: "offered";
      readonly aspect: PoolAspect;
      readonly cardId: CardId;
      /** The Card Tier the card is printed at, which is the space's tier unless the fallback chain was used. */
      readonly cardTier: CardTier;
    }
  | { readonly tier: ShopTier; readonly state: "sold" }
  | { readonly tier: ShopTier; readonly state: "empty"; readonly aspect: PoolAspect };

/** The Helicarrier's three spaces: one Tier-B, one Tier-A and one Tier-S, keyed by the tier it sells. */
export interface Shop {
  readonly spaces: Readonly<Record<ShopTier, ShopSpace>>;
}

/** What both Agents share: the pool, the shop, the Shawarma supply and the one seeded random stream every mode roll comes from. */
export interface EndeavorShared {
  readonly assetPool: AssetPool;
  readonly shop: Shop;
  /**
   * Copies of Shawarma left for the whole run (ticket 06). Finite and outside the Asset Pool; a result that rolls
   * Shawarma once it is empty pays XP Compensation instead (printed p. 5).
   */
  readonly shawarma: number;
  /** The engine's mulberry32 state: same run plus same state, the same shop and the same rolls. */
  readonly rng: RngState;
  /** Append-only, one entry per draw. */
  readonly rolls: readonly Roll[];
  /** The unrevealed hero decks, one list per tier, in the table's order (ticket 08). */
  readonly influenceDeck: InfluenceDeck;
  /** The heroes revealed but not yet recruited, shared by both Agents (ticket 08). */
  readonly candidates: readonly Candidate[];
}

/** What a purchase changed: the bucket its copy left, and what it cost. */
export interface PurchaseDetail {
  readonly bucket: BucketKey;
  readonly cost: number;
}

/** What a deck move changed: the card, and the source that keeps it out of (or in) the pool. */
export interface MoveDetail {
  readonly cardId: CardId;
  readonly cardTier: CardTier | null;
  readonly source: AssetSource;
}

/** What a sale changed: the card, the source that had a bucket to return to, and what it paid (ticket 10). */
export interface SellDetail {
  readonly cardId: CardId;
  readonly cardTier: CardTier | null;
  readonly source: AssetSource;
  readonly xp: number;
}

/** What an R&D bundle changed (ticket 19): the Aspect, its cost, the D6 face, the cards granted and any compensation. */
export interface ResearchDetail {
  readonly aspect: PoolAspect;
  readonly cost: number;
  /** The bundle roll's face (1–6): 1–2 three Tier-B, 3–4 Tier-B and Tier-A, 5–6 one Tier-S. */
  readonly roll: number;
  /** Each Asset granted, with its Card Tier and source: after a fallback, the tier says where it really came from. */
  readonly cards: readonly OwnedAsset[];
  /** XP paid for the bundle's cards the Supply could not pay (100 each, below Tier B). */
  readonly compensation: number;
}

/** What trading one Asset changed (ticket 24): who gave, who received, and the copy that moved between General Assets. */
export interface TradeAssetDetail {
  readonly from: AgentId;
  readonly to: AgentId;
  readonly cardId: CardId;
  readonly cardTier: CardTier | null;
  readonly source: AssetSource;
}

/** What trading XP changed (ticket 24): who gave, who received, and how much moved. */
export interface TradeXpDetail {
  readonly from: AgentId;
  readonly to: AgentId;
  readonly amount: number;
}

/** What swapping Aspects changed (ticket 24): each Agent's learned Aspects before the swap, which the swap exchanges. */
export interface SwapAspectsDetail {
  readonly learned: Readonly<Record<AgentId, readonly string[]>>;
}

/** What buying an Aspect changed (ticket 11): the Aspect, its cost, the cards it brought and any draw left unfilled. */
export interface LearnAspectDetail {
  readonly aspect: PoolAspect;
  readonly cost: number;
  /** Each Asset taken, with its Card Tier and source: after a fallback, the tier says where it really came from. */
  readonly cards: readonly OwnedAsset[];
  /** How many of the 15 draws the Supply could not fill; the XP was still paid. */
  readonly shortfall: number;
}

/**
 * What claiming a Clearance rank changed (ticket 20): the column and rank, what it cost, and its grant — the
 * set-aside card that entered the claimer's General Assets, a Mastery Unit at ranks 09–10, or neither at rank 05
 * (the Life Model Decoy access that claim earned is derived from the rank-05 claims themselves; see `rules/clearance.ts`).
 */
export interface ClearanceClaimDetail {
  readonly specialization: Specialization;
  readonly rank: ClearanceRank;
  readonly cost: number;
  /** The set-aside copy granted, in the Inventory it entered; null at the LMD rank and the Mastery ranks. */
  readonly card: OwnedAsset | null;
  /** Ranks 09 and 10 grant a Mastery Unit, not a card. */
  readonly masteryUnit: boolean;
}

/** What choosing (or switching to) a Specialization changed (ticket 20): the column the Agent now follows. Free. */
export interface ClearanceSpecializationDetail {
  readonly specialization: Specialization;
}

/**
 * What a launch changed: the Encounter the run is waiting on. It carries the printed row and the game's own inputs, so
 * a finished game can be attributed back to this run and DZ without re-deriving anything from the game state.
 */
export interface LaunchDetail {
  /** `<run id>/R-01/DZ-1/1`: the campaign input's own node id, which the game save carries. */
  readonly nodeId: string;
  readonly reality: number;
  readonly dz: number;
  /** 1 for the first attempt at this Reality × DZ, 2 for the next, and so on. */
  readonly attempt: number;
  readonly scenarioId: string;
  readonly modularSetIds: readonly string[];
  /** The sets whose rewards count (the rulebook's "up to 2"): a subset of `modularSetIds`. */
  readonly rewardModularSetIds: readonly string[];
  /** The hero each Agent commanded, in seat order (ticket 14): the identity the game was seated with. */
  readonly heroCardIds: readonly [CardId, CardId];
  /** The game's attempt seed, drawn from the run's stream and recorded in the roll log as well. */
  readonly seed: number;
}

/**
 * One Loot Drop of a settlement draft: what it rolled and how far it has been resolved.
 *
 * A drop is resolved by a card (`pick`), by the special Shawarma copy (`shawarma`), by XP Compensation
 * (`compensation`), or by `nothing`. A Tier B/A/S roll whose Aspect Roll came up 6 waits as `state: "aspect"` until the
 * Agent names one; every other card drop is `state: "card"`, waiting for the Agent to pick from its bucket.
 */
export interface SettlementDrop {
  /** In draw order: Agent 1's drops, then Agent 2's (an influence loot appends after them). */
  readonly n: number;
  readonly agent: AgentId;
  /** Which settlement source paid it (ticket 07); the page words each source differently. */
  readonly source: DropSource;
  readonly lootTier: LootTier;
  /** The Reward Table's die. */
  readonly d6: number;
  readonly reward: RewardType;
  /** The Aspect Roll's die, absent for a Tier-C Basic card and `nothing`. */
  readonly aspectRoll?: number;
  /** The Aspect it named, absent while a rolled 6 waits for the Agent. */
  readonly aspect?: PoolAspect;
  readonly state: "aspect" | "card" | "resolved";
  /** Resolved by a card: the copy the Agent picks, out of the bucket's Card Tier. */
  readonly pick?: OwnedAsset;
  /** Resolved as a Shawarma copy (source `"shawarma"`). */
  readonly shawarma?: true;
  /** Resolved as XP instead of a card (50 for a Tier-C Basic reward, 100 otherwise). */
  readonly compensation?: number;
  /** The Card Tier the reward named, so a line can say the chain fell from it. */
  readonly rewardTier?: CardTier;
  /** The Card Tier the drop actually drew from, once it has a card. */
  readonly bucketTier?: CardTier;
  /** A minion drop's card and the printed health whose band picked its Loot Tier. */
  readonly minion?: { readonly cardId: CardId; readonly hp: number };
  /** A modular drop's set and tier. */
  readonly modularSet?: { readonly setId: string; readonly tier: ModularTier };
  /** A queued achievement drop: the `n` of the `achievement` payment event that owes it, resolved by this draft. */
  readonly achievementPayment?: number;
  /** An achievement drop of this draft: the printed line it pays (a queued drop, or a Reality completion's Drop). */
  readonly achievementLineId?: string;
}

/** Where a drop came from. The DZ row and the loss row each pay a flat set of tiers; a minion and a modular set name
 * the card or set that produced theirs. */
export type DropSource = "dz" | "modular" | "minion" | "loss" | "influence" | "achievement";

/** One awarded XP line of a settlement draft. The DZ row used to be a bare `dzXp`; every source is a line now, so the
 * Aftermath reads one list and the history keeps the provenance of each number. */
export interface SettlementXpLine {
  readonly agent: AgentId;
  readonly source: "dz" | "modular" | "sideScheme" | "loss" | "compensation" | "achievement";
  readonly amount: number;
  /** An achievement line: the printed line that completing it pays. */
  readonly achievementLineId?: string;
  /** A compensation line: the drop that paid it. */
  readonly drop?: number;
  /** A side-scheme line: how many completed schemes the count covered (the house-rule line states it). */
  readonly sideSchemes?: number;
  /** A loss line: the difficulty whose row paid it. */
  readonly difficulty?: EndeavorDifficulty;
  /** A modular line: the counted sets it summed, highest tier first. */
  readonly modularSets?: readonly { readonly setId: string; readonly tier: ModularTier }[];
}

/** One cell of an Agent's H.E.R.O. document. Its three checkboxes are derived from the win log, never stored. */
export interface HeroCell {
  /** The starting hero written into R-01/Tier C at Suit-Up, or the hero recruited into this cell. */
  readonly recruit: CardId | null;
}

/** An Agent's H.E.R.O. document: six Realities × four tiers, one cell each. */
export type HeroDocument = Readonly<Record<RealityNumber, Readonly<Record<InfluenceTier, HeroCell>>>>;

/** A revealed but unrecruited hero. The Candidate Pool is shared by both Agents. */
export interface Candidate {
  readonly identityCardId: CardId;
  /** The hero's own tier, which is the completed cell's next tier (a Tier-C checkbox reveals a Tier-B hero). */
  readonly tier: InfluenceTier;
  readonly revealedBy: AgentId;
  /** The settle event that earned the checkbox, once committed; null while it is still a draft. */
  readonly settlement: number | null;
  /** Where it was revealed, for provenance. */
  readonly source: { readonly reality: RealityNumber; readonly tier: InfluenceTier; readonly slot: 1 | 2 | 3 };
}

/** The unrevealed hero decks, one list per tier, in table order. Shared by both Agents. */
export interface InfluenceDeck {
  readonly byTier: Readonly<Record<InfluenceTier, readonly CardId[]>>;
}

/** What an influence checkbox's award may be answered with. */
export type InfluenceChoice = "reveal" | "loot";

/**
 * One influence checkbox a win filled, and the choice it earned. It lives on the Settlement draft until the commit; the
 * choice must be made before the Aftermath can be left, so no award outlives its draft in this slice.
 */
export interface InfluenceAward {
  readonly agent: AgentId;
  readonly reality: RealityNumber;
  /** The cell whose checkbox was crossed: the DZ's own tier. */
  readonly tier: InfluenceTier;
  readonly slot: 1 | 2 | 3;
  /** `["reveal"]`, or `["reveal", "loot"]` once a candidate of the target tier exists. */
  readonly options: readonly InfluenceChoice[];
  readonly resolution:
    | {
        readonly kind: "reveal";
        readonly identityCardId: CardId;
        /** Where in the tier deck the hero sat, so undo reinserts it exactly. */
        readonly deckIndex: number;
      }
    | { readonly kind: "loot"; readonly lootTier: LootTier }
    | null;
}

/** What an influence choice recorded (a pre-commit choice rides the `settle` event; a post-commit one would be its own). */
export interface InfluenceDetail {
  readonly settlement: number;
  readonly reality: RealityNumber;
  readonly tier: InfluenceTier;
  readonly slot: 1 | 2 | 3;
  readonly choice: InfluenceChoice;
  readonly identityCardId?: CardId;
  readonly lootTier?: LootTier;
}

/**
 * One achievement line this victory is completing, worked out when the draft is drawn (ticket 21). Its XP rides
 * `xp` as `achievement` lines; a Reality completion's Drop rides `drops` in this same draft (ticket 22 replaces
 * that Drop with the On Leave choice). The payment itself is recorded at the commit as an `achievement` event.
 */
export interface SettlementAchievementAward {
  readonly lineId: string;
  /** Who is paid: both Agents for every shared line (no Solo Operations line completes from a victory yet). */
  readonly agents: readonly AgentId[];
  /** XP paid to each receiving Agent; 0 for a Drop line. */
  readonly xp: number;
  /** The Loot Tier of the Drop this award carries in this draft, or null for an XP line. */
  readonly lootTier: LootTier | null;
  /** The Decoration the block earns with this line, where this line completes the block. */
  readonly decoration?: string;
  /** Mastery Units granted to each receiving Agent with this line (a completed Reality, a Decoration, or both). */
  readonly masteryUnits?: number;
  /** The Reality this line completed, where it is a Realities line (ticket 22's choice reads it). */
  readonly reality?: RealityNumber;
}

/**
 * What an Agent may answer a Reality completion's choice with (ticket 22, printed p. 13): send one of their own
 * recruited heroes On Leave, or take the printed Loot Drop instead. There is no third option and no banking the choice.
 */
export type LeaveChoice = { readonly kind: "drop" } | { readonly kind: "leave"; readonly identityCardId: CardId };

/**
 * A Reality completion's choice as answered on the draft. A leave names the hero and the exact document cell it sat
 * in, so the commit empties that cell and undo restores precisely it; a drop that resolved in the draft names its tier.
 */
export type LeaveResolution =
  | { readonly kind: "drop"; readonly lootTier: LootTier }
  | {
      readonly kind: "leave";
      readonly identityCardId: CardId;
      /** The Reality of the cell the hero was recruited into (not necessarily the completed Reality). */
      readonly reality: RealityNumber;
      /** The tier of that cell, which is the tier whose Influence Deck the hero returns to. */
      readonly tier: InfluenceTier;
    };

/**
 * One Agent's share of a Reality completion's printed choice (ticket 22): per Agent inside the completing
 * settlement's draft, like an influence award. `options` is `["leave", "drop"]` while the Agent has a recruited
 * hero to send, and `["drop"]` with the Drop already resolved when they have none — the Drop is then forced.
 * Reality #06 prints no Drop and no choice, so it never carries one of these.
 */
export interface LeaveAward {
  readonly agent: AgentId;
  /** The printed Realities line that completed (`reality-01-complete` … `reality-05-complete`). */
  readonly lineId: string;
  /** The Reality this completion finished. */
  readonly reality: RealityNumber;
  /** The Loot Tier of the Drop the choice is taken instead of. */
  readonly lootTier: LootTier;
  readonly options: readonly ("leave" | "drop")[];
  readonly resolution: LeaveResolution | null;
}

/** What a recruit wrote: the hero, the completed cell and the cell it went into. */
export interface RecruitDetail {
  readonly reality: RealityNumber;
  readonly completedTier: InfluenceTier;
  readonly targetTier: InfluenceTier;
  readonly identityCardId: CardId;
}

/** What returning a completed cell's unchosen candidates put back into a tier's deck. */
export interface InfluenceReturnDetail {
  readonly tier: InfluenceTier;
  readonly identityCardIds: readonly CardId[];
}

/**
 * The worked-out, unapplied result of one finished Encounter: a Settlement draft. It lives on the run, so it survives a
 * reload, and nothing is awarded until `commitSettlement` applies it.
 */
export interface EndeavorSettlement {
  /** The launched attempt's node id; the run has exactly one draft at a time. */
  readonly nodeId: string;
  readonly attempt: EndeavorAttempt;
  /** A win pays the DZ row and the modular rows; a loss pays its own row and neither of those. */
  readonly outcome: "win" | "loss";
  /** The engine's own reason, e.g. "villainDefeated". */
  readonly reason: string;
  /** ISO 8601, supplied by the caller. */
  readonly settledAt: string;
  /** Every XP line, in payout order: per Agent, by source. */
  readonly xp: readonly SettlementXpLine[];
  /** The drops, in draw order. */
  readonly drops: readonly SettlementDrop[];
  /** A loss pays a SHIELD Tech card: one offer per Agent, answered on this draft. A win has none. */
  readonly tech: readonly TechOffer[];
  /** Credited defeats whose printed health has no Loot band (1). They pay no drop but the Aftermath still names the
   * defeat, because it happened; keeping them apart from `drops` means no fake roll enters the log. */
  readonly unbandedMinions: readonly UnbandedMinion[];
  /** The influence checkboxes a victory filled, Agent 1 then Agent 2; a loss and a void have none. */
  readonly influence: readonly InfluenceAward[];
  /** The achievement lines this victory completes (wins only; absent on drafts written before ticket 21). */
  readonly achievements?: readonly SettlementAchievementAward[];
  /** The Reality completion's On Leave-or-Drop choices this victory earned, per Agent (ticket 22; absent on
   * drafts written before it, and on drafts whose victory completed no Reality with a printed Drop). */
  readonly leaves?: readonly LeaveAward[];
  /** Pooled Candidates an Influence Deck Reset returned to its tier's deck while this draft was drawn, in pool
   * order, so the commit can record them on its settle event for undo. Absent when no reset returned any. */
  readonly influenceResetReturns?: readonly Candidate[];
  /** The Life Model Decoy call each Agent made in this Encounter, or null: on a team win a calling Agent is
   * settled as a loss (loss row and Tech lifecycle) while still earning the influence award. Ticket 21's
   * achievements read this record and the draft's outcome. Absent on drafts written before the call existed. */
  readonly lmdCalls?: Readonly<Record<AgentId, LmdCall | null>>;
  /** The roll-log range the draft drew, 1-based and inclusive; null when it drew nothing. */
  readonly rolls: { readonly from: number; readonly to: number } | null;
}

/** A credited minion defeat that no Loot Tier covers. */
export interface UnbandedMinion {
  readonly agent: AgentId;
  readonly cardId: CardId;
  readonly hp: number;
}

/**
 * Campaign state, not an Asset: the SHIELD Tech card an Agent holds is never in General Assets, never sold and never
 * returned to a pool bucket. It is a constant of the eight-card display, so only who holds which card is stored.
 */
export interface HeldTech {
  readonly cardId: CardId;
  /** On its Enhanced face, after a second consecutive loss flipped it. */
  readonly enhanced: boolean;
}

/** What an Agent decided about its SHIELD Tech card in a loss Aftermath. */
export type TechDecision =
  | { readonly kind: "none" }
  | { readonly kind: "take"; readonly cardId: CardId }
  | { readonly kind: "keep" }
  | { readonly kind: "enhance" }
  | { readonly kind: "swap"; readonly cardId: CardId };

/** One Agent's Tech choice on a loss draft. Its decision defaults to something that needs no answer, so leaving the
 * Aftermath is never blocked. */
export interface TechOffer {
  readonly agent: AgentId;
  /** `take` when the Agent holds nothing; `upgrade` when it holds the previous loss's card. */
  readonly kind: "take" | "upgrade";
  /** The display's cards it may name: the eight, less the other Agent's held card and its own. */
  readonly cardIds: readonly CardId[];
  readonly decision: TechDecision;
}

/** What the Agents owe the Helicarrier before the next Encounter. */
export interface Debrief {
  readonly outcome: "win" | "loss";
  /** ISO 8601, supplied by the caller. */
  readonly at: string;
}

/** What a settlement awarded, kept on its `settle` event so the run's history is the provenance record. */
export interface SettlementDetail {
  readonly nodeId: string;
  readonly reality: number;
  readonly dz: number;
  readonly attempt: number;
  readonly scenarioId: string;
  readonly difficulty: EndeavorDifficulty;
  readonly seed: number;
  readonly outcome: "win" | "loss" | "void";
  /** What each Agent gained: every XP line plus their own compensation. */
  readonly xp: Readonly<Record<AgentId, number>>;
  /** Every Asset each Agent gained: looted picks and Shawarma copies. */
  readonly cards: Readonly<Record<AgentId, readonly OwnedAsset[]>>;
  /** Shawarma copies awarded, both Agents together. */
  readonly shawarma: number;
  readonly rolls: { readonly from: number; readonly to: number } | null;
  /** The Tech card each Agent held before the commit, so undo can put it back. */
  readonly techBefore: Readonly<Record<AgentId, HeldTech | null>>;
  /** The Tech card each Agent held after the commit. */
  readonly techAfter: Readonly<Record<AgentId, HeldTech | null>>;
  /** Each Agent's consecutive-loss count before the commit (`techBefore`'s companion). */
  readonly lossStreakBefore: Readonly<Record<AgentId, number>>;
  /** The influence checkboxes the win filled and the choice each earned, so undo can reverse a reveal exactly. */
  readonly influence?: readonly InfluenceAward[];
  /** The pooled Candidates an Influence Deck Reset returned to the deck during this settlement (full records, so
   * their provenance survives), so undo can put exactly those Candidates back in the pool. Absent on settlements
   * written before the reset existed, and on settlements whose draws never reset a deck; those undo as before. */
  readonly influenceResetReturns?: readonly Candidate[];
  /** The modular sets in play for this Encounter, so the win log alone derives Modular Sets progress (ticket 21). */
  readonly modularSetIds?: readonly string[];
  /** The achievement lines this settlement paid, in payment order (ticket 21). Absent when it paid none. */
  readonly achievementLines?: readonly string[];
  /** Queued achievement payments this settlement's draft resolved, by payment event `n` (ticket 21). */
  readonly achievementDropsResolved?: readonly number[];
  /** The Life Model Decoy call each Agent made in this Encounter, or null — the per-Agent treatment settlement
   * paid from, kept here so replay and undo (and ticket 21's achievements) read the same record. Absent on
   * settlements written before the call existed; those undo as before. */
  readonly lmdCalls?: Readonly<Record<AgentId, LmdCall | null>>;
  /** The Reality completion choices this settlement committed, per Agent (ticket 22): what undo reads to put a
   * sent hero back in its cell and lift it out of its tier's deck. Absent on settlements written before ticket 22. */
  readonly leaves?: readonly LeaveAward[];
}

/**
 * What paying an achievement recorded (ticket 21): the printed line, who was paid, and what they received — XP
 * at once, a queued Loot Drop (resolved in a later Aftermath, FIFO), and any Mastery Unit the completion carried
 * (a Decoration's, a completed Reality's, or both). One event per line completion; the two Agents a shared line
 * pays ride the same event. A payment a settlement caused names that settlement, so undoing it unpays the line.
 */
export interface AchievementPaymentDetail {
  readonly lineId: string;
  readonly block: string;
  readonly agents: readonly AgentId[];
  /** XP paid to each receiving Agent; 0 for a Drop line. */
  readonly xp: number;
  /** The queued Drop's Loot Tier, or null when the line pays XP (or, for a Reality, its Drop resolved in-draft). */
  readonly lootTier: LootTier | null;
  /** The event `n` whose cause completed the line (a purchase, a recruit, the settlement itself…). */
  readonly cause: number;
  /** The `n` of the `settle` event that paid it, where a settlement's commit paid it. */
  readonly settlement?: number;
  /** This payment's Drop already resolved inside its own settlement's draft (a Reality completion). */
  readonly lootResolvedInSettlement?: boolean;
  /** The Decoration gained with this payment, where this line completed its block. */
  readonly decoration?: string;
  /** Mastery Units granted to each receiving Agent with this payment. */
  readonly masteryUnits?: number;
  /** The Reality completed, where the line is a Realities line. */
  readonly reality?: RealityNumber;
  /** Each receiving Agent's On Leave-or-Drop choice for a Realities line (ticket 22), where the completing
   * settlement's draft offered one. Absent on payments written before ticket 22 and on back-paid catch-all lines. */
  readonly leaves?: readonly LeaveAward[];
}

/** What taking or (un)equipping a Mastery Card changed (ticket 23): the card, from the shared Mastery deck. */
export interface MasteryDetail {
  readonly cardId: CardId;
}

/** Undoing a settlement: the event it reverses. */
export interface UndoDetail {
  /** The `n` of the `settle` event being reversed. */
  readonly settlement: number;
}

/** One thing that happened to a run and changed it: a purchase, an Asset entering or leaving a deck, a launch, a
 * settled Encounter, or a settlement being undone. A roll is a draw; an event is a decision. Both live beside each other
 * so a provenance screen can read the run in order. */
export interface RunEvent {
  /** 1-based position in the run's event log. */
  readonly n: number;
  /** ISO 8601, supplied by the caller: the package never reads a clock. */
  readonly at: string;
  readonly kind:
    | "purchase"
    | "sell"
    | "learn-aspect"
    | "research-and-development"
    | "clearance-claim"
    | "clearance-specialization"
    | "trade-asset"
    | "trade-xp"
    | "swap-aspects"
    | "mastery-take"
    | "mastery-equip"
    | "mastery-unequip"
    | "equip"
    | "unequip"
    | "launch"
    | "settle"
    | "undo"
    | "recruit"
    | "achievement"
    | "influence-return";
  /** Which Agent the event belongs to; `"shared"` for a decision about the run itself (a launch or a settlement). */
  readonly agent: AgentId | "shared";
  /** One line a history or provenance screen can show as it stands. */
  readonly result: string;
  /** Machine-readable detail: the bucket key and cost for a purchase, the card and its source for a move, the Encounter
   * for a launch, what each Agent gained for a settlement, which settlement an undo reverses. */
  readonly detail:
    | PurchaseDetail
    | SellDetail
    | LearnAspectDetail
    | ResearchDetail
    | ClearanceClaimDetail
    | ClearanceSpecializationDetail
    | TradeAssetDetail
    | TradeXpDetail
    | SwapAspectsDetail
    | MoveDetail
    | LaunchDetail
    | SettlementDetail
    | InfluenceDetail
    | RecruitDetail
    | InfluenceReturnDetail
    | AchievementPaymentDetail
    | MasteryDetail
    | UndoDetail;
}

/**
 * The Encounter a run has launched and not yet settled. It lives on the run (not only in the history) because it is the
 * one thing a finished game has to find: the game save carries `campaignId` + `nodeId`, and `nodeId` must lead back to
 * exactly one run. Ticket 06 clears it when the result is settled.
 */
export interface EndeavorAttempt {
  readonly nodeId: string;
  readonly reality: number;
  readonly dz: number;
  readonly attempt: number;
  readonly scenarioId: string;
  readonly difficulty: EndeavorDifficulty;
  readonly modularSetIds: readonly string[];
  readonly rewardModularSetIds: readonly string[];
  readonly seed: number;
  /** ISO 8601, supplied by the caller. */
  readonly launchedAt: string;
}

/** One Agent's persistent state. */
export interface EndeavorAgent {
  readonly id: AgentId;
  readonly identityCardId: CardId;
  readonly startingAspect: StartingAspect;
  /** The Agent's deck: a copy, so editing a saved deck elsewhere cannot change a run in progress. */
  readonly deck: DeckContents;
  /** The owned Assets in the deck (the starter package starts here); `deck` is kept in step from this list. */
  readonly deckAssets: readonly OwnedAsset[];
  /** The Agent's XP balance: what a purchase is paid from, never substituted for by a pool quantity. */
  readonly xp: number;
  /** The Aspects this Agent may buy and deck cards from ("basic" plus the starting Aspect at Suit-Up). */
  readonly unlockedAspects: readonly string[];
  /** Owned Assets that are not in the deck. */
  readonly generalAssets: readonly OwnedAsset[];
  /** The SHIELD Tech card this Agent holds, or null. Never an `OwnedAsset`: see `HeldTech`. */
  readonly shieldTech: HeldTech | null;
  /** Losses since the last victory: the second consecutive one allows the flip or the swap. */
  readonly lossesInARow: number;
  /** The Agent's H.E.R.O. document: the starting hero, then every recruit, by Reality and tier (ticket 08). */
  readonly heroDocument: HeroDocument;
}

/** One stored Endeavor campaign. */
export interface EndeavorRun {
  readonly schemaVersion: number;
  readonly modeVersion: string;
  readonly id: string;
  /** "Black Widow & Hulk · 2026-12-08": automatic, never edited. */
  readonly name: string;
  /** ISO 8601, supplied by the caller, so nothing here reads a clock. */
  readonly createdAt: string;
  /** The run's seed: every mode roll (shop, Loot, influence) comes from it. */
  readonly seed: number;
  /** IndexedDB revision, incremented by every write (`CampaignRecord`'s convention). */
  readonly revision: number;
  /** The write's token, so a conditional write can tell two writes at one revision apart. */
  readonly writeId: string;
  readonly agents: readonly [EndeavorAgent, EndeavorAgent];
  /** The state the two Agents share: the Asset Pool, the Helicarrier shop, the run's RNG and its roll log. */
  readonly shared: EndeavorShared;
  /** Append-only: every purchase and every deck move, in the order they happened. */
  readonly history: readonly RunEvent[];
  /** The Encounter this run is waiting on, or null before the first launch and after a settlement (ticket 06). */
  readonly activeAttempt: EndeavorAttempt | null;
  /**
   * The Settlement draft of a finished Encounter: worked out, persisted, awarding nothing. While it exists the run
   * cannot shop or launch; its own Aftermath resolves it and `commitSettlement` clears it (ticket 06).
   */
  readonly pendingSettlement: EndeavorSettlement | null;
  /**
   * The reset the Helicarrier is owed before the next Encounter (ticket 07): a win makes the Restock obligatory, a loss
   * leaves it to the Agents. While it is set the run cannot launch; performing it clears it.
   */
  readonly debrief: Debrief | null;
}
