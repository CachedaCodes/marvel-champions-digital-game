/**
 * The Endeavor run record: the persistent state of one campaign, and the only thing a run stores.
 *
 * One record holds both Agents and (from ticket 03 on) the state they share. It is plain serializable data — no
 * functions, no class instances — so a run travels through IndexedDB, a save file and device sync unchanged.
 */
import type { CardId, DeckContents } from "@mc/content";
import type { StartingAspect } from "../data/starterPackages.js";

/**
 * The record's shape version, bumped when a field changes meaning. Runs are disposable in this fork: a run written by
 * another version of the mode is deleted, not migrated (owner decision, 2026-12-08).
 */
export const ENDEAVOR_RECORD_SCHEMA = 1;

/**
 * The version of the mode's own data (tiers, packages, the pool). Stored so a later build can tell a run written
 * against different data apart. Nothing acts on it yet.
 */
export const ENDEAVOR_MODE_VERSION = "1";

/** Which of the two Agents a value belongs to. */
export type AgentId = "A1" | "A2";

/**
 * One Asset an Agent owns, identified by the pool bucket it came from: the same card may sit in two Card Tiers as two
 * independent Assets, so the bucket — not the card id — is its identity.
 */
export interface OwnedAsset {
  readonly cardId: CardId;
  readonly cardTier: "C" | "B" | "A" | "S";
}

/** One Agent's persistent state. */
export interface EndeavorAgent {
  readonly id: AgentId;
  readonly identityCardId: CardId;
  readonly startingAspect: StartingAspect;
  /** The Agent's deck: a copy, so editing a saved deck elsewhere cannot change a run in progress. */
  readonly deck: DeckContents;
  readonly xp: number;
  /** The Aspects this Agent may buy and deck cards from ("basic" plus the starting Aspect at Suit-Up). */
  readonly unlockedAspects: readonly string[];
  /** Assets the Agent owns that are not in its deck. */
  readonly generalAssets: readonly OwnedAsset[];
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
}
