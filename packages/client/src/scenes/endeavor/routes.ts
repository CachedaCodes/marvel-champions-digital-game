/**
 * What each Endeavor screen is started with — the contract between screens built by different hands, the way
 * `scenes/campaign/routes.ts` is the campaign's.
 *
 * Every screen loads its own state through `endeavorService()`: the run home is started with a run id, never with a
 * copy of the record, so a run is read from its one store and never from a stale hand-off.
 *
 *   Title ─▶ Shelf ─▶ Suit-Up ─▶ Run home
 *              ▲                    │
 *              └────────────────────┘
 */
import type { AgentId } from "@mc/endeavor";

/** `/endeavor`. No start data: the shelf is read from storage (the route is `standalone`). */
export type EndeavorShelfData = Record<string, never>;

/** `/endeavor/suit-up`. No start data: the eight Tier-C heroes come from the package's tier table. */
export type EndeavorSuitUpData = Record<string, never>;

/** `/endeavor/hub`. The run to show; ticket 3 grew the screen into the Helicarrier without moving the route. */
export interface EndeavorHubData {
  readonly runId: string;
}

/** `/endeavor/deck`. The run whose two Agents' decks are shown, by id like every other Endeavor screen. */
export interface EndeavorDeckData {
  readonly runId: string;
  /** The Agent to open on (the plate an Agent pressed on the run home); absent: the first seat. */
  readonly agent?: AgentId;
}

/** `/endeavor/map`. The Reality × DZ map of one run: the run it reads, by id. */
export interface EndeavorMapData {
  readonly runId: string;
}

/** `/endeavor/aftermath`. The run whose Settlement draft is resolved and committed. */
export interface EndeavorAftermathData {
  readonly runId: string;
}

/** `/endeavor/hero`. The run whose H.E.R.O. document is shown and recruited from. */
export interface EndeavorHeroData {
  readonly runId: string;
}

/** `/endeavor/clearance`. The run whose shared Clearance document is shown and claimed from. */
export interface EndeavorClearanceData {
  readonly runId: string;
}

/** `/endeavor/log`. One run's event and roll log, read-only by id like every other Endeavor screen. */
export interface EndeavorLogData {
  readonly runId: string;
}
