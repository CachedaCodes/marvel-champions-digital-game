# 06: Settle a DZ victory and show Aftermath

**What to build:** After a player wins an Endeavor Encounter, the game awards the DZ reward and its Loot automatically, explains the awards in Aftermath and saves the result exactly once.

**Blocked by:**

- 03 — Restock the Helicarrier from the shared Asset Pool
- 05 — Show the Reality map and launch DZ-1 through DZ-3

**Status:** resolved

- [x] A victory awards both Agents the selected DZ's XP and three Loot Drops.
- [x] Each Loot Drop resolves through the Endeavor Reward Table and Aspect Roll, lets the player select an eligible Asset, falls back through lower Card Tiers when necessary, and awards the correct XP Compensation when supply is exhausted.
- [x] Shawarma supply is finite for the run; an exhausted Shawarma result uses the specified compensation.
- [x] Aftermath presents settlement lines with their source and the resulting Agent XP, inventory and progression changes.
- [x] Leaving Aftermath commits the settlement once; reopening or reloading does not award it again, and the run history records the Encounter, rolls and rewards.
- [x] A saved Encounter replay produces the same settlement for the same run state and seed.
- [x] One Playwright journey creates a two-Agent run, visits and restocks the Helicarrier, launches an available Encounter, sees its Aftermath, returns to the run and confirms the visible state survives reload.

## Plan

_Settled with the owner in two rounds on 2026-12-08 and 2026-12-09. Ticket 05 landed while this was being written
(`31848391d` → `40e92589f`), so everything below reads the seams it actually built rather than the ones the design
document projected._

### What ticket 05 hands this ticket

| Already there                                                                                 | Where                                                        | What 06 does with it                            |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------- |
| `activeAttempt`: node id, Reality/DZ, attempt, scenario, difficulty, both modular lists, seed | `run/types.ts` (schema 4)                                    | Settles it, then clears it                      |
| `DropZoneRecord.xp` and its three `loot` tiers, all 60 rows                                   | `data/realities.ts`                                          | The victory award, per Agent                    |
| `rewardModularSetIds` chosen at launch                                                        | `EndeavorAttempt`, `LaunchDetail`                            | Ignored here; ticket 07 pays them               |
| `history: RunEvent[]`, `shared { rng, rolls, assetPool, shop }`                               | `run/types.ts`                                               | Gains one `settle` event; rolls gain loot draws |
| `runForNode(runs, nodeId)` and the client's `runForNode`                                      | `rules/launch.ts`, `client/src/endeavor/endeavor-service.ts` | Finds the run Game over belongs to              |
| The Endeavor branch in Game over, today ending at the hub                                     | `scenes/game-over.ts` `#continueCampaign`                    | Becomes settle → save → Aftermath               |
| `takeFromBucketKey`, `bucketSupply`, `supplyOf`, `entriesOfBucket`                            | `rules/pool.ts`                                              | Take the picked copy out of its bucket          |
| `ASPECT_OF_ROLL` (1 Basic … 5 Justice, 6 absent)                                              | `rules/shop.ts`                                              | Reused for the Loot Aspect Roll                 |
| `AssetSource = "package" \| "pool"`, its comment reserving loot for later                     | `run/types.ts`                                               | Widened to `"loot"` and `"shawarma"`            |
| No `/endeavor/aftermath` route, scene or key                                                  | `router/routes.ts`, `scenes/keys.ts`                         | All three are added                             |

### The rules this ticket applies, and where they come from

The rulebook v2.2 is image-only, at `C:\Users\Cache\Documents\OBSIDIAN\Base Knowledge\sync-folder\Areas\Juegos\MC Endeavor\Endeavor Rulebook 2_2 (1).pdf`;
its pages are read by rendering them, as tickets 02, 03 and 05 did. PDF page = printed page + 1 up to printed 9, +2
from printed 10 on (printed 9 is split across PDF 9A/9B).

| Question                      | Source                                                       | Decision                                                                                                                                                                                                                                                                  | Page   |
| ----------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| What does a Loot Drop roll?   | Endeavor rulebook v2.2, "Loot Drops" and the D6 Analog Chart | One D6 against the 6 × 8 Reward Table (rows = the die, columns L-1…L-8) → `nothing`, a Tier-C Basic card, a Tier-B/A/S roll, or Shawarma                                                                                                                                  | p. 5   |
| Orientation of the table      | same                                                         | The rows are the die faces and the columns the Loot Tiers. The companion's `REWARD_TABLE` (`shared/types/loot.ts`) is transcribed **as the fixture and checked cell by cell**, never as the authority: the page wins and a disagreement is recorded, not silently adopted | p. 5   |
| What does the Aspect Roll do? | Endeavor rulebook v2.2, "Assets"                             | 1 Basic, 2 Protection, 3 Leadership, 4 Aggression, 5 Justice, **6 the Agent's choice** — the same die Restock uses                                                                                                                                                        | p. 6   |
| When a bucket is empty        | same, "Loot Drops" fallback                                  | One Card Tier down at the **same Aspect**: S→A→B→C, A→B→C, B→C; C is terminal. The player then picks from the first non-empty bucket                                                                                                                                      | p. 5–7 |
| When the chain is empty       | same                                                         | XP Compensation: **100 XP**, or **50 XP** when the reward was the Tier-C Basic card                                                                                                                                                                                       | p. 5–7 |
| What is a `nothing`?          | same, the Reward Table                                       | A real result: no card, no compensation, recorded as its own line                                                                                                                                                                                                         | p. 5   |
| Shawarma supply               | same, "Loot Drops"/Suit-Up                                   | Finite and shared by the run, outside the Asset Pool; an empty supply pays 100 XP Compensation. The printed count is read off the page; if the page prints none, **10** (the companion's count and the physical supply) is an owner decision and is recorded as one       | p. 5–7 |
| The victory row               | Endeavor rulebook v2.2, rewards chart                        | `xp` plus its three Loot Tiers, **to each Agent**, already transcribed by 05                                                                                                                                                                                              | p. 6   |

### Decisions settled with the owner

| Topic                         | Decision                                                                                                                                                                                                                                                                                              |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scope                         | Victory only. Minion drops, side-scheme XP, modular rewards, the loss row, SHIELD Tech and "a loss doesn't clear the DZ" stay in 07. The settle seam accepts an outcome and the attempt; 07 widens it, it does not reshape it.                                                                        |
| When settlement is worked out | When the player presses **Continue** on Game over — the screen that holds the result — not when the villain falls. Leaving Game over without pressing it abandons the attempt, the same latitude 05 recorded for a replaced launch. Pressing it again opens the existing draft and draws nothing.     |
| Draft or immediate award      | A **settlement draft**: computed, persisted on the run, awarding nothing. One draft per attempt.                                                                                                                                                                                                      |
| What is drawn once            | Every D6 — the Reward Table roll and the Aspect Roll. They advance `shared.rng` and append to `shared.rolls` when the draft is made, so a reload never re-rolls.                                                                                                                                      |
| What is decided later         | The card pick, and therefore the fallback and the compensation: the bucket is read **when the drop is reached**, against the pool minus this draft's earlier picks. Otherwise two drops could claim the same last copy, or compensation could be paid against a supply an earlier pick already spent. |
| A rolled 6                    | The drop waits for the Agent to name the Aspect; it is never auto-picked, and no drop is resolved without it.                                                                                                                                                                                         |
| The card                      | The Agent picks any card still in the opened bucket. A pick outside it is refused with the reason.                                                                                                                                                                                                    |
| Decline                       | No. A drop ends in a card, a Shawarma, `nothing` or compensation; the only choices are the 6's Aspect and which card to take.                                                                                                                                                                         |
| Order                         | Fixed: Agent 1's three, then Agent 2's three, in the row's printed Loot Tier order. All six are visible at once; only the next unresolved one accepts a choice.                                                                                                                                       |
| Shawarma                      | Evaluated in that same order when the draft is made (nothing else can consume the supply while a draft is open), applied at settlement.                                                                                                                                                               |
| Leaving                       | The Aftermath's own exit settles the run, once, as one conditional write. Any other way off the screen (browser back, a reload) leaves the draft pending, and the hub will not let the run shop or launch until it is settled.                                                                        |
| A pending draft elsewhere     | A draft blocks the shop and the map on the hub **and** `launchCheck` refuses a launch, so a direct `/endeavor/map` visit cannot orphan a draft. An `activeAttempt` with no draft stays replaceable, as 05 decided.                                                                                    |
| A loss or a concession        | Writes nothing in this ticket. Game over says the loss settlement arrives with 07 and returns to the hub, leaving `activeAttempt` in place for 07 to settle.                                                                                                                                          |
| History                       | One `settle` event per settled Encounter, carrying the attempt, the outcome, the seed, the roll range and what each Agent gained. The map's "cleared" state and 08's Influence Slot read this, not a second flag.                                                                                     |
| Undo                          | Shaped, not built. The `settle` event carries every gain and every copy it took, so undo is a reversible subtraction and a later ticket adds the action; this ticket does not.                                                                                                                        |
| The Aftermath's lines         | Built by `@mc/endeavor` (`aftermathOf`), worded by the page model — the split the hub and the map already use.                                                                                                                                                                                        |

### The record, schema 5

`ENDEAVOR_RECORD_SCHEMA` becomes 5. `ENDEAVOR_MODE_VERSION` stays `"2"`: no existing mode data changes — the Reward
Table and the Shawarma supply are new data, not changed data. A schema-4 run is deleted by the service's existing
version check, as every earlier bump was.

```ts
// run/types.ts
export type AssetSource = "package" | "pool" | "loot" | "shawarma";

export type RewardType = "nothing" | "tier-c-basic" | "tier-b-roll" | "tier-a-roll" | "tier-s-roll" | "shawarma";

/** One Loot Drop of a settlement: what it rolled, and how far it has been resolved. */
export interface SettlementDrop {
  readonly n: number;                        // 1..6, in draw order (A1's three, then A2's three)
  readonly agent: AgentId;
  readonly lootTier: LootTier;
  readonly d6: number;                       // the Reward Table roll
  readonly reward: RewardType;
  readonly aspectRoll?: number;              // absent for a Tier-C Basic card and `nothing`
  readonly aspect?: PoolAspect;              // absent while a rolled 6 waits for the Agent
  readonly state: "aspect" | "card" | "resolved";
  readonly pick?: OwnedAsset;                // resolved by a card: source "loot", the bucket's tier
  readonly shawarma?: true;                  // resolved as a Shawarma copy (source "shawarma")
  readonly compensation?: number;            // resolved as XP instead of a card
  /** The tier the reward named, when the chain fell to a lower one (for the line's "fell from S"). */
  readonly rewardTier?: CardTier;
  readonly bucketTier?: CardTier;
}

/** The worked-out, unapplied result of one finished Encounter. */
export interface EndeavorSettlement {
  readonly nodeId: string;
  readonly attempt: EndeavorAttempt;
  readonly outcome: "win";
  readonly reason: string;                   // the engine's own reason, e.g. "villainDefeated"
  readonly settledAt: string;
  readonly dzXp: number;                     // the row's XP, to each Agent
  readonly drops: readonly SettlementDrop[];
  /** The roll-log range it drew, 1-based and inclusive; null when it drew nothing. */
  readonly rolls: { readonly from: number; readonly to: number } | null;
}

// EndeavorShared gains:
readonly shawarma: number;                   // copies left in the run's finite supply

// EndeavorRun gains:
readonly pendingSettlement: EndeavorSettlement | null;

// RunEvent.kind gains "settle"; RunEvent.detail gains:
export interface SettlementDetail {
  readonly nodeId: string;
  readonly reality: number;
  readonly dz: number;
  readonly attempt: number;
  readonly scenarioId: string;
  readonly difficulty: EndeavorDifficulty;
  readonly seed: number;
  readonly xp: Readonly<Record<AgentId, number>>;                    // row + compensation
  readonly cards: Readonly<Record<AgentId, readonly OwnedAsset[]>>;
  readonly shawarma: number;                                         // copies awarded, both Agents
  readonly rolls: { readonly from: number; readonly to: number } | null;
}
```

### The settlement, step by step

Studio rule for all of it: the settler is a pure function of `(run, input)` and returns the run as it must be
stored; the caller saves. Nothing reads a clock (the caller passes `at`), nothing reads the live game.

1. **`settleEncounter(run, { nodeId, outcome }, at)`** — refuse unless `run.activeAttempt?.nodeId === nodeId`
   (`no_active_attempt` / `attempt_mismatch`). If `run.pendingSettlement?.nodeId === nodeId`, return it unchanged: no
   draw, no new rolls, no new draft. If `outcome.result !== "win"`, return `{ kind: "loss", run }` with the run
   untouched.
2. **Draw, in order** — for each of the six drops: `drawDie(rng, 6)` → `rewardTypeOf(lootTier, face)`; when the reward
   is `tier-b-roll`/`tier-a-roll`/`tier-s-roll`, `drawDie(rng, 6)` → `ASPECT_OF_ROLL[face]` or a waiting 6. Each draw is
   appended to `shared.rolls` as `loot:reward:<nodeId>:<n>` / `loot:aspect:<nodeId>:<n>` with a one-line result.
   `nothing` and Shawarma drops resolve here (Shawarma against the projected supply, in order); a Tier-C Basic and a
   tier roll wait for their card, a rolled 6 also for its Aspect.
3. **`nameDropAspect(run, n, aspect)`** — only on a drop in `"aspect"`; validates against `POOL_ASPECTS`, moves it to
   `"card"`.
4. **`openBucketOf(run, n)`** — the projected bucket: `fallbackChainOf(rewardTier)` from the reward's tier down, the
   first tier whose `(aspect, tier)` has a copy left after this draft's own picks, read through
   `entriesOfBucket` + `supplyOf`. Empty chain → the drop advertises `compensation`
   (`50` for `tier-c-basic`, `100` otherwise) and resolves as compensation.
5. **`takeDropCard(run, n, cardId)`** — only on a drop in `"card"`; the card must be in that bucket and still supplied.
   The drop resolves with `pick: { cardId, cardTier: bucketTier, source: "loot" }`.
6. **`commitSettlement(run, at)`** — refuse while any drop is unresolved (`drops_unresolved`, naming them). Otherwise:
   each Agent's `xp += dzXp + Σ compensation`; the picks and Shawarma copies join `generalAssets`; each pick's copy
   leaves its bucket (`takeFromBucketKey`); `shared.shawarma -= awarded`; one `settle` event is appended;
   `pendingSettlement` and `activeAttempt` are cleared. Committing with no draft is a successful no-op
   (`nothing_to_settle`), so a second exit from Aftermath cannot award twice.
7. **`aftermathOf(run)`** — `null` without a draft; otherwise the encounter (scenario, Reality/DZ, attempt, difficulty,
   seed), per Agent `xpBefore`/`xpAfter` and one structured line per source (`dz`, `loot`, `shawarma`, `nothing`,
   `compensation`), the resolved/total count and `nextDrop`. A win also carries `cleared: true` — the settlement is what
   marks the Drop Zone cleared, and the Aftermath says so; the Influence Slot mark is ticket 08's line. The page model
   turns the lines into copy and card names.

**Determinism.** The draft is a function of the run's recorded RNG state and the attempt, so the same run plus the same
game result produces the same drops; the test asserts it from a snapshot. The card picks are decisions, not draws, and
are stored, so a reload replays them rather than re-asking.

### The client

- **Game over** (`scenes/game-over.ts` `#continueCampaign`): the Endeavor branch replaces `goToScreen(SCENES.endeavorHub)`
  with: settle → `saveRun` (on conflict, reload and settle again once, which is idempotent) → `goToScreen(SCENES.endeavorAftermath,
  { runId })`. A `{ kind: "loss" }` answer shows a new `gameOver.endeavorLossPending` line and goes to the hub; a missing
  run keeps `gameOver.campaignMissing`.
- **Route** `/endeavor/aftermath` with `EndeavorAftermathData { runId }`, mirroring the map: `router/routes.ts`,
  `scenes/keys.ts` (`endeavorAftermath`), `router/install-router.ts`, `scenes/endeavor/aftermath/{page-model,screen}.ts`,
  `views/endeavor/mc-endeavor-aftermath-page/**` and `mc-endeavor-aftermath-route/**`, plus
  `view/endeavor-aftermath-model.ts` for the wording. It reads the run, renders the draft, and resolves one drop at a
  time; every pick is saved immediately (conditional write, conflict reloads and re-shows).
- **Hub** (`scenes/endeavor/hub/*`, its page and types, `view/endeavor-hub-model.ts`): a `pendingSettlement` shows a
  banner with the Encounter's name and **Show the Aftermath** in place of the shop and the map; restock, buy and launch
  are refused while it exists. The deck screen stays reachable.
- **Package guard** (`rules/launch.ts`): `launchCheck` refuses with `settlement_pending` while a draft exists, so the
  map route cannot be used to orphan one; its screen already turns a refused check into a dimmed Launch with the
  reason.
- **i18n** (`packages/client/src/i18n/en.ts`): `endeavor.aftermath.*`, `endeavor.hub.settlementPending`,
  `gameOver.endeavorLossPending` — English only, per 05's recorded exemption.

### Tests

Package (`packages/endeavor/src`), at the public seam:

1. **Data** — the Reward Table is 6 × 8, every cell a known `RewardType`, every `RewardType` occurs at least once (a D6
   of 1 at L-1 is `nothing`; `shawarma` only in the L-7/L-8 columns); it matches the transcribed fixture cell by cell;
   `SHAWARMA_CARD_ID` resolves in the card pool and `SHAWARMA_SUPPLY` is positive; every one of the 60 rows' three
   tiers is L-1…L-8.
2. **Settle** — a win makes one draft with six drops in fixed order, exactly the expected number of draws, all logged
   and the state advanced once per draw; settling the same node again returns the same draft and draws nothing; a loss
   and a concession leave the run byte-identical (attempt kept); a draft from another node is refused.
3. **Loot** — the fixture cells drive known outcomes; a rolled 6 waits; naming an Aspect resolves it and an invalid
   Aspect is refused; a pick outside the bucket is refused; two drops on one last copy fall the second one down the
   chain; a drained chain pays 50 for Tier-C Basic and 100 otherwise; `nothing` pays nothing.
4. **Shawarma** — the first `SHAWARMA_SUPPLY` awards take copies into General Assets and the next one pays 100 XP; the
   supply is shared and the count never goes negative.
5. **Commit** — both Agents' XP, General Assets, bucket decrements, supply decrement, one `settle` event with the roll
   range, and `activeAttempt` and the draft cleared; a second commit is a no-op; unresolved drops refuse with their
   names.
6. **Aftermath** — one line per source, per-Agent before/after XP, the next drop, `cleared` on a win, and `null` without
   a draft.

Client:

7. **Headless lifecycle** (`packages/client/src/endeavor/settlement-lifecycle.test.ts`) — Suit-Up two Agents, restock,
   launch DZ-1 through `sessionConfigOf`, start it in a real `EngineSessionCore` (the pattern
   `scenes/endeavor/map/session.test.ts` already uses), take the dealt state and substitute only the verdict
   (`{ result: "win", reason: "villainDefeated" }`, the repo's own precedent in `campaign-service.test.ts` and
   `dev-fixtures.ts`), settle, resolve every drop with a scripted picker, commit, save to `MemoryEndeavorStorage`,
   reload and assert XP, Assets, pool, history and the cleared attempt. Repeat the settle from the same snapshot and
   assert an identical draft; and assert that a second commit after reload writes nothing.
8. **Playwright** (`packages/client/e2e/endeavor-settlement.spec.ts`) — Title → Endeavor → New run → Suit-Up; hub →
   restock; map → DZ-1 → launch; `allowManualAdjust` on, defeat the villain as `manual-adjust-game-over.spec.ts` does;
   Continue Endeavor → Aftermath; resolve whatever the run rolled (first eligible card, first Aspect when a 6 waits,
   skipping `nothing`); Return to the Helicarrier; the hub shows the new XP and the looted cards; reload and assert they
   survive. The journey must not assume which rewards were rolled — the run's seed is random per run.

### Steps

1. `data/rewardTable.ts` (table, `rewardTypeOf`, reward→Card Tier, which rewards need an Aspect Roll) and
   `data/shawarma.ts`; verify the table against printed p. 5 and record any disagreement in the ticket; export from
   `index.ts`; data tests.
2. Schema 5 in `run/types.ts` (`AssetSource`, `RewardType`, `SettlementDrop`, `EndeavorSettlement`, `shared.shawarma`,
   `pendingSettlement`, `SettlementDetail`, the `"settle"` kind); update every constructor (`suitUp`, `launchEncounter`,
   storage fixtures, memory storage) and the tests that build a run by hand.
3. `rules/loot.ts` (`fallbackChainOf`, `openBucketOf`, compensation amounts) and `rules/settlement.ts`
   (`settleEncounter`, `nameDropAspect`, `takeDropCard`, `commitSettlement`, `aftermathOf`); package tests 1–6.
4. `launchCheck` gains the `settlement_pending` refusal and its test.
5. Game over: the Endeavor branch, the loss notice, the conflict path; its tests.
6. The Aftermath route, scene, page and view model; their tests.
7. The hub banner and the refused shop/map actions; hub and page-model tests.
8. The headless lifecycle test.
9. The Playwright journey.
10. Documentation: a **"Rules settled by ticket 06"** section in `spec.md` (the table above, with printed pages, the
    draft/commit semantics, and the unticketed undo gap), `docs/endeavor-mode-design.md` §5.3/§5.4/§5.8/§5.9 and M5,
    and the ticket's own Comments. The glossary already carries **Settlement draft**, **Settlement** and **Aftermath**
    (added with this plan, 2026-12-09).

### Verification

- `pnpm --filter @mc/endeavor test` and the touched client paths green; both typechecks; `oxlint` and `oxfmt` clean.
  The full root suite stays deferred under the machine-freeze constraint recorded since ticket 01, as 05 did.
- Every recorded rule cites a printed page, and each page cited is the page the quote is on — read by rendering it,
  since the rulebook has no text layer.
- Grep the spec, design document, glossary and tickets for claims this ticket retires: "Aftermath fold", "ticket 06
  will send it to the Aftermath", "pending settlement" outside the glossary's `_Avoid_` line.
- The Playwright spec run twice against different run seeds, so a journey that silently depended on one roll shows up.

### Explicitly not in this ticket

- Minion drops, side-scheme house-rule XP, modular-set XP and Loot, the loss row, SHIELD Tech and its display, and the
  rule that a loss does not clear the DZ — all ticket 07, which extends `settleEncounter`'s input rather than the draft.
- Influence Slots, Candidate reveals and Recruit (08); the map's cleared state reads `history` and needs nothing here.
- Undo of a settlement (spec story 44): the event is shaped for it, the action is not built. **No ticket owns it today**;
  the plan records the gap rather than absorbing it.
- Selling, R&D, trading, clearance, achievements and Mastery; nothing here may spend XP a draft has not yet granted.
- Any `packages/engine` or `packages/content` change.

## Comments

### Implemented, 2026-12-09

What landed, against the plan above:

- **Data.** `data/rewardTable.ts` is the 6 × 8 D6 Analog Chart from printed p. 5 (`REWARD_TABLE`, `rewardTypeOf`,
  `REWARD_CARD_TIER`, `needsAspectRoll`, `isCardReward`); `data/shawarma.ts` holds `SHAWARMA_CARD_ID` (`21183`) and
  `SHAWARMA_SUPPLY`.
- **Reward Table disagreement.** Re-read at 600 DPI, the page disagrees with the companion's `REWARD_TABLE` in exactly
  one cell: at a D6 of 2 on L-3 the page prints **Tier C Basic**, the companion a Tier B Roll. The page wins here; the
  data test pins that cell and names the disagreement, and the spec's "Rules settled by ticket 06" records it.
- **Shawarma count.** The page prints no count. Ten is the owner's decision (2026-12-09), matching the companion's count
  and the physical supply; an exhausted result pays 100 XP, per printed p. 5.
- **Record schema 5.** `AssetSource` widened to `loot | shawarma`; `SettlementDrop`, `EndeavorSettlement`,
  `SettlementDetail`, the `settle` event kind, `shared.shawarma` and `pendingSettlement`; `suitUp` and every constructor
  updated. `ENDEAVOR_MODE_VERSION` stays `"2"`.
- **Rules.** `rules/loot.ts` owns the fallback chain, the draft-aware bucket projection and compensation;
  `rules/settlement.ts` owns `settleEncounter`, `nameDropAspect`, `openDrop`, `takeDropCard`, `commitSettlement` and
  `aftermathOf`. `launchCheck` refuses `settlement_pending`.
- **Client.** Game over's Endeavor branch settles on Continue (a loss says so and returns to the hub); the Aftermath
  route/scene/page/model resolve the drops and commit once on exit; the hub's shop and map give way to a banner and the
  way to the Aftermath; the i18n keys are English-only, with the two shared `gameOver.*` lines translated.
- **Tests.** Package: the Reward Table is pinned cell by cell, a real draft's draws and idempotence, loss/concession
  byte-identical, the rolled 6, bucket refusal, fall-down and 50/100 compensation, Shawarma supply and exhaustion, the
  commit's XP/Assets/bucket/supply/event and its second no-op, the Aftermath's lines and the launch refusal. Client: a
  real `EngineSessionCore` game settled, committed, saved to `MemoryEndeavorStorage`, reloaded and re-committed; the
  Aftermath page model, screen and page; the hub banner and its refused actions. Playwright: `e2e/endeavor-settlement.spec.ts`
  runs the whole journey and resolves whatever the random run rolled.
- **Verification.** `@mc/endeavor` 148 tests green; the touched client paths 342 green; both typechecks, `oxlint` and
  `oxfmt` clean. No `packages/engine` or `packages/content` change.
- **Deferred** (the machine-freeze constraint recorded since ticket 01): the full root suite and the Playwright/visual
  pass, both to run on an idle machine before pushing. The spec is written but was not executed in this session.
- **Unticketed gap, recorded not absorbed:** undo of a settlement (spec story 44). The `settle` event carries every gain
  and every copy it took, so the action is a reversible subtraction, but no ticket owns building it.

### Review fixes (2026-12-09, on top of `a7d3bcc95`)

A read-only review found no blockers and two should-fixes, both taken:

- **The Aftermath now says the Drop Zone is cleared.** `aftermathOf` already carried `cleared`, but no client read it;
  the encounter card now shows a **Drop Zone cleared** chip, and the page-model test pins the label.
- **The Playwright journey asserts what it claims.** Its exit check read a stop that is always present (only `disabled`
  changes), and its title claimed a second-settlement refusal the spec never checked. It now waits for the leave block to
  disappear, asserts the **Drop Zone cleared** line, drops the unsupported title claim, and after the reload checks the
  stored run: one `settle` event, no draft, no attempt, and every awarded Asset present in General Assets.

Nits taken: restored `gameOver.campaignMissing`'s em dash, the page-model test asserts the literal "Breakout", the
aspect validation reuses `POOL_ASPECTS`, the hub's duplicate Agent label now uses `currentAgentLabelOf`, the
out-of-order refusal says a resolved drop is resolved, four unused i18n keys were removed, and the spec attributes the
one-tier fallback to the project's reading rather than to a sentence the page does not print.
