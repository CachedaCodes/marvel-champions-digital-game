# 05: Show the Reality map and launch DZ-1 through DZ-3

**What to build:** A player can inspect Endeavor's full Reality × Drop Zone map, choose an available Reality 01 encounter, and launch both Agents in the normal local game session.

**Blocked by:** 01 — Create and resume a two-Agent run

**Status:** resolved

- [x] Mode data contains all 60 Reality × DZ records from the Endeavor rulebook, including encounter choices, difficulty, reward row and applicable modular-set metadata.
- [x] DZ-6/1 through DZ-10/5 are represented as equivalent records across Realities, and DZ-4/5 and DZ-9/10 as flexible influence requirements—not invented hybrid DZs.
- [x] Every referenced encounter resolves to a playable scenario in the game's content pool; every DZ row has its required XP and three Loot Tiers.
- [x] The Reality map shows the full campaign structure while only Reality 01 DZ-1, DZ-2 and DZ-3 can be launched in this slice.
- [x] The player can choose an encounter from an available DZ and eligible modular sets, and see the selected difficulty before launch.
- [x] The launched game seats both Agents with their run-owned identities and decks and carries the correct DZ, campaign context and deterministic attempt seed.
- [x] The normal game save/replay retains enough context to attribute the completed Encounter to the correct Endeavor run and DZ.

## Plan

_Ticket 05 has no plan section of its own in the tracker (01–04 do); this records the one actually implemented._

### Where the printed rows come from

- **The rewards chart (rulebook v2.2, printed p. 6)** prints all 60 rows: six Realities, ten DZs each, with a
  difficulty, an XP award and three Loot Tiers. `packages/endeavor/src/data/realities.ts` keeps one literal per printed
  line and builds `DROP_ZONES` (60 entries) from it.
- **The H.E.R.O. document (printed pp. 9A–9B)** prints five encounter lists, not ten: DZ-6 offers DZ-1's, DZ-7 DZ-2's,
  DZ-8 DZ-3's, DZ-9 DZ-4's and DZ-10 DZ-5's. `ENCOUNTER_GROUPS` keeps those five lists and `encounterGroupOf` maps a DZ
  to one. The document's `Collector #2: E.T.M.` / `Collector #1: I.T.M.` shorthand resolves to Escape the Museum and
  Infiltrate the Museum.
- **The same document's middle influence column** is printed `DZ 4/5` (Tier B) and `DZ 9/10` (Tier S): one checkbox
  either DZ may fill. `INFLUENCE_SLOTS` holds the two acceptable DZ numbers on one slot; no `4/5` record exists.
- **The modular checklist (printed pp. 9A–9B)** is `data/modularSets.ts`: 47 game encounter sets, one M tier each, with
  the chart's reward row (M-1 +25 XP/L-1 … M-5 +125 XP/L-4). The checklist's spellings are mapped to the game's ids
  (`Goblin Gimmick` → `goblin_gimmicks`, `Master of Time` → `mot`, `Wrecking Crew` → `wrecking_crew_modular`).

### The slice's scope decisions

- **Only Reality 01 DZ-1..3 launch.** Every row is data; `playable` is true only for those three. The map draws the
  rest dimmed with "Not in this build", so the full campaign is visible without offering a game the slice cannot run.
- **The printed modular sets are all in play.** A launch sends exactly the encounter's printed list
  (`ENCOUNTER_MODULAR_SETS`, equal to the scenario's `recommendedModularSetIds`, which match the game's own
  `modularSetCount` for every DZ-1..3 encounter). Endeavor rewards "up to 2 sets": the two highest M tiers are the
  default (`rewardModularSetsOf`), and when an encounter brings three (Crossbones) the dialog lets the player swap which
  pair counts.
- **Heroic is data-only.** The mode's Heroic differs from the engine's official rule (design doc §10). Reality 01 is
  all Standard, so `gameDifficultyOf` maps Heroic I–III as Expert II plus the heroic level (the rulebook's own "Heroic
  Mode (using Expert II)") but no Heroic row is reachable in this slice.

### Shape of the change

- `packages/endeavor/src/data/realities.ts` — `REALITIES`, `DROP_ZONES`, `ENCOUNTER_GROUPS`, `INFLUENCE_SLOTS`,
  `dropZoneOf`, `encounterGroupOf`, `influenceTierOf`, `isPlayableDropZone`.
- `packages/endeavor/src/data/modularSets.ts` — `MODULAR_TIER_REWARDS`, `MODULAR_SET_TIERS`, `modularTierOf`,
  `rewardModularSetsOf`, `modularRewardFor`.
- `packages/endeavor/src/rules/launch.ts` — `launchCheck` (the dimmed Launch and the refusal), `launchEncounter`
  (draws the attempt seed from the run's stream, logs the roll and the `launch` event, stores `activeAttempt`),
  `seatOf` (expanded deck + off-Aspect grants counted toward 40–50), `gameDifficultyOf`, `nodeIdOf`, `runForNode`.
- `run/types.ts` — record schema 4, `EndeavorAttempt`, `LaunchDetail`, the `launch` event kind (`agent: "shared"`).
- Client: `scenes/endeavor/map/{page-model,screen,session}.ts`, `views/endeavor/mc-endeavor-map-page/**`,
  `mc-endeavor-map-route`, the route/scene/key registrations, the Hub's "Reality map" button, the service's
  `runForNode`, and the one branch in Game over that returns an Endeavor save to its run home (ticket 06 has since
  made that branch settle the run and open the Aftermath).

### Verification

- `@mc/endeavor`: data tests (60 rows, three Loot Tiers, encounter equivalence, flexible slots, the 47-set checklist)
  and launch tests (node id/attempts, difficulty mapping, refusals, seats/grants, engine `validateDeck` second opinion,
  per-attempt seeds and the roll/event log, `runForNode`).
- Client: the map page model (six realities, ten cells, only three playable; dialog encounters and reward sets), the
  screen (read/launch/conflict/failed start), `sessionConfigOf`, the page's events, the service's `runForNode`, and a
  data test resolving every encounter and modular id against `POOL_SCENARIOS` / `POOL_ENCOUNTER_SETS`.
- Typechecks, `oxlint` and `oxfmt` clean; the full root suite stays deferred (the machine-freeze risk recorded since
  ticket 01).

## Comments

### 2026-12-09 — resolved

Implemented the full 60-row map and the launch seam. `@mc/endeavor` 114 tests green; the touched client paths
(`src/endeavor`, `src/scenes/endeavor`, `src/views/endeavor`, `src/router`, `src/view/endeavor-map-model.test.ts`)
249 tests green; both typechecks, `oxlint` and `oxfmt` clean.

**Decisions recorded in the spec** ("Rules settled by ticket 05") and the design document §5.4, §5.8, §5.9 and M4:
schema 4 with `activeAttempt`, mode version stays `"2"`, all printed modular sets in play with the two highest paying
rewards (the player may choose another pair where three are in play), and the Heroic labels mapping to the engine's
level with the mode's own Heroic difference still open.

**Deliberately not in this ticket:** the Aftermath (landed by ticket 06, which now settles a victory and opens it);
SHIELD Tech grants (07); H.E.R.O. progression and Recruit (08); and unlocking Aspects. The Heroic rows are data-only
until §10's discrepancy is settled.

### Review fixes (2026-12-09, on top of `31848391d`)

A read-only review found no blockers and these should-fixes, all taken:

- **Run-scoped node ids.** `nodeId` is now `<run id>/R-01/DZ-1/1`, not `R-01/DZ-1/1`: two runs both launching their
  first attempt at the same DZ would otherwise share one key and Game over could settle the wrong run.
- **Heroic uses Expert II.** `gameDifficultyOf` now maps Heroic I–III to expert mode with Standard II and Expert II
  plus the heroic level, per the rulebook's "Heroic Mode (using Expert II)"; the mode's own Heroic variant stays the
  open §10 question.
- **Modular sets are validated by the package.** `ENCOUNTER_MODULAR_SETS` transcribes each printed encounter's sets,
  `launchCheck` requires exactly that list, and the map reads the same data. A client test keeps it equal to the app's
  scenario records. (A missing/extra set would have been refused by the game builder _after_ the attempt was saved.)
- **Errors are visible.** A launch failure closes the dialog before saying so (the dialog covered the error line);
  launch controls ignore input while a launch is in flight; after a started game, a refused navigation tries the board
  instead of re-enabling Launch.
- **i18n parity.** `gameOver.continueEndeavor` is translated; the parity test now exempts Endeavor's own keys by the
  owner's English-only decision, so the suite is green instead of 139 keys red.
- **Tests strengthened.** A real `EngineSessionCore` game is built from the plan (both seats, granted copies, campaign
  context); the chart's 25 "Reality R DZ+5 = Reality R+1 DZ" pairs are asserted; every playable encounter's printed
  sets are checked against the pool and the M-tier checklist; the influence slots are cross-checked against
  `influenceTierOf`; and the screen's conflict/failed-start paths are still covered.
- **Small corrections:** `EndeavorAttempt.difficulty` is the printed union rather than `string`; the dialog heading pads
  Reality to `01`; the intro no longer hardcodes which DZs are playable; the hint no longer claims the highest tiers stay
  chosen after a swap; dead keys were removed; `runForNode` uses one pass over storage; `ENDEAVOR_CAMPAIGN_ID` replaced
  the literal; BOMs and the `/endeavor/map` cold-start case were fixed.

Left as a deliberate choice: a new launch replaces the run's `activeAttempt` (one local session, one game at a time),
so the previous attempt is abandoned rather than settled; ticket 06 settles the latest.
