# 07: Settle encounter-event and loss rewards

**What to build:** The Aftermath settlement includes Endeavor's additional rewards from minion defeats, side schemes, modular sets and losses, with credit and DZ progression applied correctly.

**Blocked by:** none — 02 (`eccba0d65`), 04 (`82f3c39b8`), 05 (`31848391d` → `40e92589f`) and 06 (`a7d3bcc95` →
`e62490efc`) are all resolved. This ticket needs 04's ownership model to grant Loot and Tech cards, and 06's draft and
commit to extend; the list above used to omit 04.

**Status:** resolved

- [x] A credited minion defeat grants the responsible Agent a Loot Drop by the minion's printed health: 2–4 gives L-1, 5–7 gives L-2, and 8 or more gives L-3; a minion that prints 1 health has no band and pays no drop.
- [x] Each completed side scheme grants 50 XP to both Agents as the documented house rule, and the Aftermath identifies it as such.
- [x] Modular-set XP and Loot are settled for both Agents from the pair of sets the launch recorded, one Loot Drop per counted set per Agent, on a victory only.
- [x] A loss awards both Agents the XP and Loot Drop for the Encounter difficulty: Standard I (150 XP/L-2), Standard II (200 XP/L-3), Expert I (250 XP/L-4), or Expert II+ (300 XP/L-5).
- [x] A lost Encounter does not complete the DZ or mark an Influence Slot, and the `settle` event carries the outcome so 08 can derive both from victories only; a win still applies its DZ reward exactly once.
- [x] A conceded or `teams` result releases the attempt as a void: no XP, no Loot, no Tech card, no Drop Zone, one recorded line.
- [x] After a loss, each Agent may take one normal SHIELD Tech card from the shared eight-card display into their deck for the next Encounter; after a second consecutive loss they may flip it to its Enhanced side or swap it for another card from the display.
- [x] A victory returns the Agent's SHIELD Tech card to the display and removes it from their deck.
- [x] No Agent's deck ever holds more than one SHIELD Tech card, and the card never counts toward the 40–50 range.
- [x] After a win the shop must be restocked before the next launch; after a loss the Agents choose whether to reset it.
- [x] The latest settlement can be undone from the run's log, reversing every stored effect without rewinding a roll.
- [x] Headless integration tests use actual game outcomes and per-seat minion credit, and verify provenance, persistence, replay, settlement idempotency, undo and the debrief gate.

## Plan

_Decisions settled with the owner across two rounds on 2026-12-09. Tickets 04, 05 and 06 all landed while this was being
written, so everything below reads the seams they actually built, not the ones the design document projected. One of
06's own claims is corrected here: it said 07 would "extend `settleEncounter`'s input rather than the draft". It cannot —
the loss row, the modular rows and a game's minion defeats are more drops through the same commit — but it is still a
widening of the draft, not a new settlement mechanism._

### What tickets 04, 05 and 06 hand this ticket

| Already there                                                                                                             | Where                                                      | What 07 does with it                                                         |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `activeAttempt`: node id, Reality/DZ, attempt, scenario, difficulty, `modularSetIds`, `rewardModularSetIds`, seed         | `run/types.ts` (schema 4)                                  | The loss row reads `difficulty`; the modular rows read `rewardModularSetIds` |
| `pendingSettlement` draft, one commit, idempotent re-entry, empty-chain compensation, blocking while it exists            | `rules/settlement.ts`, `rules/launch.ts`                   | The loss and every extra line ride the same draft, screen and commit         |
| Six drops per win; Reward Table, Aspect Roll, tier fallback, Shawarma supply                                              | `rules/loot.ts`, `data/rewardTable.ts`, `data/shawarma.ts` | Unchanged: modular, minion and loss drops are more drops through it          |
| `MODULAR_TIER_REWARDS`, `MODULAR_SET_TIERS` (rulebook pp. 9A–9B), `rewardModularSetsOf` (two highest), `modularRewardFor` | `data/modularSets.ts`                                      | Pays them; invents no tier and re-derives no pair                            |
| Owned Assets with a `source`; `deckAssets` / `generalAssets`; `deck === deckOf`; `validateRunDeck`                        | `run/types.ts`, `rules/deck.ts`                            | The held Tech joins `deckOf` and the ownership set, never the pool           |
| `AssetSource = "package" \| "pool" \| "loot" \| "shawarma"`                                                               | `run/types.ts`                                             | Unchanged: the Tech card is campaign state, not an Asset                     |
| `aftermathOf`, the Aftermath route/page/model, the hub's draft banner                                                     | `rules/settlement.ts`, `client/src/scenes/endeavor/**`     | New sources, the Tech chooser, `cleared` = win, undo and the debrief         |
| `settleEncounter` returns `{ kind: "loss", run }` untouched, keeping `activeAttempt` **for this ticket**                  | `rules/settlement.ts`                                      | Becomes the real loss and void branches                                      |
| Game over's Endeavor branch: `teams` → `conceded`, a loss says it "arrives with 07" and goes to the hub                   | `scenes/game-over.ts`                                      | Carries the game's own facts in and opens the loss Aftermath                 |
| `SettlementDetail` with no outcome field; `settle` events are the provenance record                                       | `run/types.ts`, 06's plan                                  | `outcome` is added so 08 derives slots from victories only                   |
| Undo "shaped, not built; **no ticket owns it**"                                                                           | 06's comments                                              | 07 owns it                                                                   |
| Post-debrief Restock left as a seam                                                                                       | 03's seams                                                 | 07 enforces it                                                               |

### The rules this ticket applies, and where they come from

The rulebook v2.2 is image-only, at `C:\Users\Cache\Documents\OBSIDIAN\Base Knowledge\sync-folder\Areas\Juegos\MC
Endeavor\Endeavor Rulebook 2_2 (1).pdf`; pages are read by rendering them, as tickets 02, 03, 05 and 06 did. The owner's
transcription (`…\MC Endeavor\MC Endeavor.md`) is the cross-check, never the authority.

| Question                   | Source                                   | Decision                                                                                                                                                                                                                                                                                             | Page                                            |
| -------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Minion defeat reward       | Endeavor rulebook v2.2, in-play counters | A credited defeat pays a Loot Drop by **printed health**: 2–4 → L-1, 5–7 → L-2, 8+ → L-3. A 1-health minion has no band and pays nothing (owner, 2026-12-09: no invented L-1).                                                                                                                       | p. 6 (with the loss row ticket 02 cites)        |
| Who is credited            | same + `record-feats.ts`                 | The seat whose card dealt the last hit on it that turn; an encounter card's hit credits nobody, so it pays nothing; a minion defeated by the other seat's effect credits the hitter (the fold's recorded reading).                                                                                   | p. 6                                            |
| Side scheme XP             | same, in-play counters                   | **+50 XP** per completed side scheme, to **both** Agents. House rule (design document D11): the rulebook gives it to the Agent who completed it. The Aftermath says "house rule".                                                                                                                    | p. 6                                            |
| Modular-set reward         | same, rewards chart + H.E.R.O. checklist | M-1 +25/L-1 … M-5 +125/L-4; only the two highest-tier sets count; the pair is the one the launch recorded. Paid to both Agents, one drop per counted set each, on a victory.                                                                                                                         | pp. 6, 9A–9B                                    |
| Encounter loss             | same, rewards chart                      | Standard I 150 XP/L-2 · Standard II 200/L-3 · Expert I 250/L-4 · Expert II+ 300/L-5, to both Agents, **plus** a SHIELD Tech card. Heroic I–III are "Expert II+".                                                                                                                                     | p. 6                                            |
| SHIELD Tech display        | same, "Tech"                             | The eight Sinister Motives Tech upgrades (`27182a`–`27189a`), one shared display, never consumed: a card is in the display or in one Agent's deck. Take one after a loss; a second consecutive loss may flip it to its Enhanced face or swap it; a victory returns it; never more than one per deck. | p. 10                                           |
| Is the Tech counted?       | RRG v1.8 p. 49 + card data               | It prints `permanent`, so it never counts toward 40–50; it is Basic, so the Aspect gate already allows it; `deckLimit: 1` caps it.                                                                                                                                                                   | p. 49                                           |
| Shop reset after a mission | Endeavor rulebook v2.2, Helicarrier      | "Después de una misión, si fue un éxito, los assets se resetean. Si no, el jugador elige si resetea la tienda": after a win the Restock is owed, after a loss it is the Agents' choice. The rulebook's debrief happens just before the next mission.                                                 | Helicarrier pages; record the page when re-read |
| A game with no result      | engine `GameOutcome`                     | A concession is "played-but-unresolved", not a loss: it pays nothing and marks nothing. Awarding it would make conceding the cheapest XP-and-Tech farm in the mode.                                                                                                                                  | —                                               |

Every one of these is re-read at 600 DPI during implementation, and a disagreement between the page and the owner's
transcription is recorded in this ticket rather than silently adopted (06's Reward Table precedent, which found one).

### Decisions settled with the owner

| Topic                     | Decision                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scope boundary            | 06 owns the victory path: the DZ row, the Loot machinery, the draft, the commit, the Aftermath shell, the replay and the Playwright journey. 07 owns every other settlement source, the loss and void paths, the Tech lifecycle, the debrief Restock, undo, and the game-fact input the settler needs. 06 stays as it is apart from the widening below.                             |
| Minion credit data        | Extend the client's feat fold with `SeatFeats.defeatedMinions?: readonly CardId[]` and bump `SUMMARY_VERSION` 7 → 8. The credit reading that already exists (`record-feats.ts`: last hit this turn, encounter-card hits credit nobody) is the authority; 07 must not re-implement it in the package. Health comes from `@mc/content` by card id, which `characterDefeated` carries. |
| Minion health bands       | 2–4 → L-1, 5–7 → L-2, 8+ → L-3; 1 → no drop, named on the line rather than silently skipped.                                                                                                                                                                                                                                                                                        |
| In-play rewards on a loss | Minion drops and side-scheme XP are settled on a loss too: they happened. The DZ row and the modular rows are a victory's.                                                                                                                                                                                                                                                          |
| Modular payment           | `attempt.rewardModularSetIds` verbatim (a player's override is honoured), the two rows' XP summed to **both** Agents, and **one Loot Drop per counted set per Agent**; victory only.                                                                                                                                                                                                |
| A concession              | A recorded **void**: the attempt is released, no XP, no drop, no Tech, no Drop Zone, one `settle` event with `outcome: "void"`. The run must not stay stuck on the attempt, and 08 must see no victory.                                                                                                                                                                             |
| The loss                  | The **same draft**, `outcome: "loss"`: the loss row's XP as lines plus one drop per Agent, and the Tech choice on the draft. Same screen, same commit, same one-exit idempotence.                                                                                                                                                                                                   |
| Drop order and scale      | Per Agent, grouped by source: DZ row (printed order), modular (highest tier first), minion defeats in game order, loss; then Agent 2's. Each credited defeat is **its own drop and its own roll**; the page groups identical tiers for reading.                                                                                                                                     |
| SHIELD Tech model         | Campaign state, not ownership: `agent.shieldTech = { cardId, enhanced } \| null`, plus `agent.lossesInARow`. `deckOf` appends it; `validateRunDeck`'s ownership set includes it; the display is not stored, because it is a constant of eight and the only state is who holds one.                                                                                                  |
| The Tech choice           | Made in the loss Aftermath, committed with the settlement: `take` on a first loss, `keep` / `enhance` / `swap` after a second consecutive one, `none` always allowed. `lossesInARow` increments on a loss commit and resets on a win commit; a void leaves it untouched.                                                                                                            |
| The debrief               | `run.debrief = { outcome, at } \| null`, set by the commit. `launchCheck` refuses while it is set; the hub offers the reset (a win owes it, a loss may skip it). Performing either clears it, saved.                                                                                                                                                                                |
| Undo                      | Only the latest settlement, only while the `settle` event is the last event in the log: reverse XP, the Assets (returning each pool copy to its bucket), the Shawarma supply, the Tech state and the loss streak; append an `undo` event naming the settlement; never rewind the roll log or re-roll a Loot pick. It does not restore the debrief.                                  |
| Drop Zone completion      | Left to 08. 07 stores no cleared flag: the `settle` event carries the outcome and `rules/events.ts` gains `settledEvents(run)` (settlements no undo names), which is what 08 and the map read. `aftermathOf.cleared` becomes `outcome === "win"`.                                                                                                                                   |
| Record version            | `ENDEAVOR_RECORD_SCHEMA` 5 → 6. `ENDEAVOR_MODE_VERSION` stays `"2"`: the loss rows and the Tech display are new data, not changed data (06's precedent). A schema-5 run is deleted by the service's existing check.                                                                                                                                                                 |
| Screens                   | No new route. The Aftermath gains the new line sources, the Tech chooser and the cleared-only-on-a-win chip; the hub gains the debrief prompt and an Undo on the last settlement; Game over gains the loss and void outcomes.                                                                                                                                                       |

### The record, schema 6

```ts
// run/types.ts

/** Campaign state, not an Asset: it is never in General Assets, never sold and never returned to a bucket. */
export interface HeldTech {
  readonly cardId: CardId;
  /** On its Enhanced face, after a second consecutive loss flipped it. */
  readonly enhanced: boolean;
}

export interface EndeavorAgent {
  // …unchanged: id, identityCardId, startingAspect, deck, deckAssets, xp, unlockedAspects, generalAssets
  readonly shieldTech: HeldTech | null;
  /** Losses since the last victory: the second consecutive one allows the flip or the swap. */
  readonly lossesInARow: number;
}

/** What the Agents owe the Helicarrier before the next Encounter. */
export interface Debrief {
  readonly outcome: "win" | "loss";
  /** ISO 8601, supplied by the caller. */
  readonly at: string;
}

export interface EndeavorRun {
  // …unchanged
  readonly debrief: Debrief | null;
}

/** One awarded XP line. The DZ row used to be `dzXp`; it is a line now, so the Aftermath reads one list. */
export interface SettlementXpLine {
  readonly agent: AgentId;
  readonly source: "dz" | "modular" | "sideScheme" | "loss" | "compensation";
  readonly amount: number;
  /** What produced it, structured: the page model words the line, as everywhere else in the mode. */
  readonly drop?: number;
  /** A side-scheme line: how many completed schemes the count covered (the house-rule line states it). */
  readonly sideSchemes?: number;
  /** A loss line: the difficulty whose row paid it. */
  readonly difficulty?: EndeavorDifficulty;
  /** A modular line: the counted sets it summed. */
  readonly modularSets?: readonly { readonly setId: string; readonly tier: ModularTier }[];
}

/** Where a drop came from; the page words each one differently. */
export type DropSource = "dz" | "modular" | "minion" | "loss";

export interface SettlementDrop {
  // …unchanged fields, plus:
  readonly source: DropSource;
  /** A minion drop's card and the printed health that picked its band. */
  readonly minion?: { readonly cardId: CardId; readonly hp: number };
  /** A modular drop's set and tier. */
  readonly modularSet?: { readonly setId: string; readonly tier: ModularTier };
}

export interface EndeavorSettlement {
  // …unchanged: nodeId, attempt, reason, settledAt, drops, rolls
  readonly outcome: "win" | "loss";
  /** Replaces `dzXp`: one line per source per Agent, in payout order. */
  readonly xp: readonly SettlementXpLine[];
  /** A loss only: the Tech decision each Agent may make. */
  readonly tech: readonly TechOffer[];
}

export type TechDecision =
  | { readonly kind: "none" }
  | { readonly kind: "take"; readonly cardId: CardId }
  | { readonly kind: "keep" }
  | { readonly kind: "enhance" }
  | { readonly kind: "swap"; readonly cardId: CardId };

export interface TechOffer {
  readonly agent: AgentId;
  /** "take" when the Agent holds nothing; "upgrade" when it holds the previous loss's card. */
  readonly kind: "take" | "upgrade";
  /** The display's cards it may name: the eight, less the other Agent's held card and its own. */
  readonly cardIds: readonly CardId[];
  /** Defaults to `none` on a take and `keep` on an upgrade, so leaving the Aftermath is never blocked. */
  readonly decision: TechDecision;
}

/** What a settlement changed, so undo is a subtraction and the history is the provenance record. */
export interface SettlementDetail {
  // …unchanged: nodeId, reality, dz, attempt, scenarioId, difficulty, seed, xp, cards, shawarma, rolls
  readonly outcome: "win" | "loss" | "void";
  readonly techBefore: Readonly<Record<AgentId, HeldTech | null>>;
  readonly techAfter: Readonly<Record<AgentId, HeldTech | null>>;
  readonly lossStreakBefore: Readonly<Record<AgentId, number>>;
}

/** Undoing a settlement: the event it reverses. */
export interface UndoDetail {
  /** The `n` of the `settle` event being reversed. */
  readonly settlement: number;
}
```

`RunEvent.kind` gains `"undo"`; `RunEvent.detail` gains `UndoDetail`. `SettleRequest` gains the game's own facts:

```ts
export interface SettleRequest {
  readonly nodeId: string;
  readonly outcome: EncounterOutcome;
  /** Credited minion defeats by Agent, in the order they happened (the feat fold's reading). */
  readonly minionsDefeated: Readonly<Record<AgentId, readonly CardId[]>>;
  /** Side schemes defeated this game, both seats together. */
  readonly sideSchemesDefeated: number;
}
```

### The settlement, step by step

Still one pure function of `(run, input)` returning the run as it must be stored; the caller saves. Nothing reads a clock
or the live game.

1. **`settleEncounter(run, request, at)`** — refuse unless `run.activeAttempt?.nodeId === request.nodeId`; refuse with
   `invalid_game_facts` when `sideSchemesDefeated` is not a non-negative integer or a credited card id does not resolve
   to a minion in the pool (a content bug, said loudly rather than paid as nothing). Return the existing draft unchanged
   when it is that node's (no draw, no new roll). Then branch on the outcome:
   - `win` → the draft of §"What a win adds".
   - `loss` → the draft of §"What a loss adds".
   - `conceded` / `teams` → a **void**: no draft. Clear `activeAttempt`, append one `settle` event with
     `outcome: "void"` and an empty award, and return `{ kind: "void", run }`. `shieldTech`, `lossesInARow` and
     `debrief` are untouched; Game over returns to the hub.

   `SettleOutcome` becomes `draft` / `void` / `refused`: a loss is a draft whose `outcome` is `"loss"`, so the client's
   branch is two-way and the Aftermath never needs to know which kind it opened.

2. **Draw, in order** — the drops are enumerated first (so the order is data, not code): per Agent, the DZ row's three,
   the counted modular rows highest tier first, the credited minions in game order, then the loss row. Each drop's Reward
   Table roll and (for a Tier B/A/S reward) its Aspect Roll advance `shared.rng` once and append to `shared.rolls` with
   `loot:<source>:<nodeId>:<n>` as the purpose. `nothing` and Shawarma resolve immediately against the projected supply;
   the rest wait for a card, a rolled 6 also for its Aspect — the machinery 06 built, unchanged.
3. **The Tech choice** — a loss draft carries one `TechOffer` per Agent, built from what it holds: `take` with the seven
   or eight cards it may name (the other Agent's held card excluded), or `upgrade` with `keep` / `enhance` / `swap`. The
   decision is set by `chooseTech(run, agent, decision)` and defaults to `none` / `keep`, so it never blocks the exit.
   Both offers are built from the same display, so the commit refuses `tech_choice_invalid` if the two Agents end up
   naming one card: the display holds a physical card, not a template.
4. **Card drops** — `nameDropAspect`, `openDrop`, `takeDropCard` unchanged; a card drop's bucket is the pool minus this
   draft's own earlier picks, so two drops can never claim one last copy, whatever their source.
5. **`commitSettlement(run, at)`** — refuse while any drop is unresolved. Then: add the `xp` lines to each Agent; add
   every pick and Shawarma copy to General Assets and take each pick out of its bucket; subtract the Shawarma; reset
   `lossesInARow` to 0 on a win (and clear `shieldTech`, the card returning to the display) or increment it on a loss and
   apply each `TechDecision`; set `debrief`; append one `settle` event carrying `SettlementDetail`; clear the draft and the
   attempt. A commit with no draft stays a successful no-op.
6. **`aftermathOf(run)`** — `null` without a draft; otherwise the encounter, per Agent before/after XP, one line per
   source (now including `modular`, `minion`, `sideScheme`, `loss`), the drops, the Tech offers, `nextDrop`, and
   `cleared: draft.outcome === "win"`.

**What a win adds.** Lines: the DZ row's XP to each Agent; each counted modular row's XP to each Agent; `50 ×
sideSchemesDefeated` to each Agent as a house rule, with its own detail; then a `compensation` line per compensating drop
at commit, as 06 does. Drops: the row's three per Agent, then one per counted set per Agent, then one per credited minion
defeat with its `lootTier` from the band. The Tech card, if held, returns (no line needed beyond the Aftermath's
"returned" note, derived from `agent.shieldTech`).

**What a loss adds.** Lines: the loss row's XP to each Agent (`LOSS_ROWS[difficulty]`), the side-scheme house rule, and the
minion drops — the same in-play rewards, because they happened. Drops: one per Agent at the loss row's Loot Tier, then the
minion drops. `dzXp` does not exist on a loss, and the modular rows do not pay. The `TechOffer`s are added.

**A void adds nothing** and never draws, so a concession cannot move the run's RNG or its economy.

**Determinism.** The draft is a function of the run's recorded state, the attempt and the game facts; the same run plus the
same result reproduces the same drops. The drop order is fixed by data, so a replayed settlement is byte-identical.

### The debrief

- `commitSettlement` sets `debrief: { outcome, at }`.
- `launchCheck` refuses with `debrief_pending` and a message naming the owed reset, so the map route cannot skip it.
- `debriefOf(run)` → `null`, `{ outcome: "win", maySkip: false }` or `{ outcome: "loss", maySkip: true }`; the hub's page
  model turns it into a prompt. `performDebrief(run, { restock }, at)` calls `restockShop` when `restock` is true and
  clears the flag either way (`restock: false` is refused for a win).
- No run event is appended: it is a shop reset, not a decision about the campaign; the shop state itself is the record.

### Undo

`undoLatestSettlement(run, at)` in `rules/settlement.ts`:

| Refusal                 | When                                                                        |
| ----------------------- | --------------------------------------------------------------------------- |
| `draft_pending`         | A draft exists; resolve it at its Aftermath first                           |
| `nothing_to_undo`       | No settlement in the history                                                |
| `settlement_not_latest` | Any event after the last `settle` (a purchase, a deck move, another launch) |

The reversal is exact: each Agent's `xp` minus the settlement's lines; every Asset it granted removed from General
Assets and returned to its `(aspect, cardTier)` bucket; `shared.shawarma` plus what it consumed; `shieldTech` and
`lossesInARow` back to `techBefore` / `lossStreakBefore`; `debrief` cleared; one `undo` event naming the settlement's
`n`. The rolls stay (a draw is never unmade) and the `settle` event stays (it happened, and the undo names it);
`settledEvents(run)` filters it out for everyone downstream.

### Brief A — the package (one agent)

- **`data/lossRewards.ts`** — `LOSS_ROWS` keyed by `EndeavorDifficulty` (Standard 150/L-2, Standard II 200/L-3, Expert
  250/L-4, Expert II and every Heroic 300/L-5), `lossRowOf(difficulty)`.
- **`data/tech.ts`** — `TECH_DISPLAY`: the eight ids, with a header naming printed p. 10 and the Sinister Motives identity.
- **`rules/minions.ts`** — `minionHealthOf(cardId, pool)`, `lootTierOfMinionHealth(hp)`, `SIDE_SCHEME_XP = 50` with the
  house-rule comment (design document D11) beside it.
- **`rules/tech.ts`** — `displayFor(agentId, run)`, `techOfferFor(run, agentId)`, `chooseTech(run, agentId, decision)`,
  `applyTech(agent, decision)`, `heldTechInDeck(agent)`; the one-per-Agent and never-the-same-card invariants.
- **`rules/settlement.ts`** — the outcome branch, the drop enumeration, the Tech offers on the draft, commit's new
  effects, `aftermathOf`'s new sources and `cleared`, `undoLatestSettlement`.
- **`rules/debrief.ts`** — `debriefOf`, `performDebrief`, the `debrief_pending` check reused by `launchCheck`.
- **`rules/events.ts`** — `settledEvents(run)` and the `undo` append helper.
- **`rules/deck.ts`** — `deckOf` appends the held Tech; `validateRunDeck`'s ownership set includes it; `countedCardsOf`
  needs nothing (the card is permanent).
- **`rules/launch.ts`** — `seatOf` adds the held Tech's id to `grantedCardIds` (so the range does not count it) and, when
  Enhanced, `grantFaces: [{ cardId, face: card.flipSide.name }]`, which the engine already turns over at setup; the deck
  list itself needs nothing, because `deckOf` is what put the card there. `launchCheck` gains `debrief_pending`.
- **`run/types.ts`** — schema 6: `HeldTech`, `shieldTech`, `lossesInARow`, `Debrief`, `debrief`, `SettlementXpLine`,
  `DropSource`, the drop's `source` / `minion` / `modularSet`, the draft's `outcome` / `xp` / `tech`, `TechDecision`,
  `TechOffer`, `SettlementDetail`'s `outcome` / `techBefore` / `techAfter` / `lossStreakBefore`, `UndoDetail`, `"undo"`;
  `suitUp` and every constructor seed the new fields.
- **`rules/problems.ts`** — `debrief_pending`, `draft_pending`, `nothing_to_undo`, `settlement_not_latest`,
  `tech_not_offered`, `tech_choice_invalid`, `invalid_game_facts`.
- **`index.ts`** — export the new surface.
- **Tests.** The band function's edges (1, 2, 4, 5, 7, 8 and a 12); every minion in `@mc/content` resolves a health and a
  band or is explicitly unbanded; `TECH_DISPLAY` is eight Basic permanents whose flip side is the Enhanced face; a win's
  full draft from a fixed run and a synthetic result (three row drops + two modular + two minions = seven per Agent);
  the two-highest pair honoured from the attempt, even when the player overrode it; a loss's draft (row XP, one drop
  each, two Tech offers); a void writes one event and no award; the 1-health minion pays no drop while its defeat is
  still shown; a credited defeat and an uncredited one differ; commit's XP lines, Tech decisions, `lossesInARow` and
  `debrief`, and two Agents naming one display card refused; the debrief gate and both of its clears; undo of a win and of a loss, each byte-exact against the pre-settle
  snapshot apart from the two events and the untouched rolls; every undo refusal; a re-settle after undo draws again
  (documented: the log is longer).

### Brief B — the client (one agent, with the repository's Lit-expert brief)

- **Feature fold** (`engine/record-feats.ts`, `engine/game-summary.ts`): `SeatFeats.defeatedMinions?: readonly CardId[]`
  appended by the same step that increments `minionsDefeated`; `SUMMARY_VERSION` 7 → 8. This is the ticket's one edit
  inside upstream client code and the only fork divergence to declare. A summary older than 8 has no field, and the
  settlement then refuses rather than guessing.
- **Game over** (`scenes/game-over.ts`): build the request from the finished game — `minionsDefeated` from
  `summary.feats` mapped by seat to `AgentId`, `sideSchemesDefeated` as the sum of `summary.sideSchemes.defeated` — and
  handle three answers: `draft` (win or loss) opens the Aftermath, `void` says the attempt was released and returns to
  the hub, `refused` keeps `gameOver.endeavorSettleFailed`. The `gameOver.endeavorLossPending` line retires.
- **Aftermath** (`scenes/endeavor/aftermath/**`, `views/endeavor/mc-endeavor-aftermath-page/**`,
  `view/endeavor-aftermath-model.ts`): the new line sources with their wording (a minion line names the minion and its
  health, a modular line its set and tier, the side-scheme line says "house rule"); grouped identical tiers; the Tech
  chooser (two Agents, the allowed decisions, the eight cards' faces); the "Drop Zone cleared" chip only on a win.
- **Hub** (`scenes/endeavor/hub/**`, `views/endeavor/mc-endeavor-hub-page/**`): the debrief prompt (Restock owed, or
  Restock/Keep) behind the existing confirm-prompt, and an Undo on the last settlement behind a confirmation, showing the
  package's refusal reason when it cannot be undone.
- **Standing screen rules.** Taps through `mc-button`/`onTap` only; every control a `data-stop`; card faces open the hover
  popover; consequences redraw from the saved run; English keys under `endeavor.aftermath.*`, `endeavor.hub.*`,
  `gameOver.*`; screenshots at `se`, `pixel`, `tablet-portrait`, `tablet` and `desktop`.
- **Tests.** Page models for the new lines, the Tech chooser and the debrief prompt; page-element stop order; the headless
  lifecycle (`client/src/endeavor/settlement-lifecycle.test.ts`) extended to a real game whose `characterDefeated` events
  and `summary.feats` agree with the settlement's minion lines, a lost attempt settled and committed with a Tech card
  taken, a reload through a second service, undo, and the debrief gate; one Playwright journey: lose a DZ-2 attempt, see
  the loss Aftermath, take a Tech card, return, reload and see it in the deck — run twice, since the run's seed decides
  what the drops rolled.

### Brief C — review (one agent, with the repository's code-reviewer brief)

Ranked blocker / should-fix / nit against this plan. Specifically check: `packages/engine` and `packages/content` are
untouched (the one divergence is `client/src/engine/record-feats.ts` + `game-summary.ts` + `SUMMARY_VERSION`); the
settlement re-reads no game state and draws only through `shared.rng`; a loss and a void can never award the DZ row or a
modular row; a minion's credit matches `feats` for the same game; the Tech card is in `deckOf`, in `grantedCardIds`, not
in `deckAssets`, not in `generalAssets`, and never in a pool bucket; `lossesInARow` moves only on a loss commit; undo is
exact and refuses everything it should; the debrief cannot be skipped on a win; every `switch` over `outcome` and over
`DropSource` is total; no screen holds run state outside its scene module.

### Documentation this ticket changes

- **`spec.md`** — a **"Rules settled by ticket 07"** section: the loss table, the minion bands with the 1-health gap, the
  house-rule side-scheme XP, the modular payment, the void, the Tech lifecycle and the debrief, each with its printed
  page; story 44's undo stops being a gap.
- **`docs/endeavor-mode-design.md`** — §5.3's settle input and lines, §5.4's Agent shape (`shieldTech`,
  `lossesInARow`) and the run's `debrief`, §5.6's Tech paragraph, §5.8's Aftermath and hub rows, §5.9 item 5 (the loss
  branch), §6 M4's acceptance line, and a pointer that `record-feats.ts` is now a declared fork divergence.
- **`docs/endeavor-glossary.md`** — **done while planning (2026-12-09)**: `Loss row`, `Tech display`, `Enhanced Tech`,
  `Void Encounter` and `Debrief` were added, and `Aftermath`'s `_Avoid_` line now says which "debrief" it must not be
  confused with.
- **`docs/adr/`** — none. The three interesting decisions (Tech as campaign state, void as a third outcome, undo as a
  reversing event) are each one field or one branch, reversible without a migration, and the spec section records them.

### Verification

- `pnpm --filter @mc/endeavor test`, typecheck, the touched client paths, `oxlint` and `oxfmt`. The full root suite only
  on an idle machine (the RAM limit recorded since ticket 01).
- By hand: launch DZ-2, lose it, and read the Aftermath (150 XP each, an L-2 drop each, the side-scheme line marked as a
  house rule, the minion lines with their healths, two Tech offers); take a card as each Agent and confirm it is in the
  deck, the display greys it, and the deck still validates; launch and lose again with the same Agent and flip or swap;
  win and confirm the Tech is gone and the DZ row paid once; reload after every step and see the same state; undo the
  win and see the XP, the Loot and the cleared state gone while the roll log keeps its lines; leave the debrief owed and
  confirm the map refuses to launch until the shop is reset.

### Explicitly not in this ticket

- Influence Slots, the H.E.R.O. document, Candidate reveals and Recruit (08), and any stored cleared flag.
- Selling, R&D, trading, aspect unlocking, clearance, achievements and Mastery; SHIELD Tech stays the only campaign card
  the deck can hold.
- Heroic difficulty's difference from the official rule (design document §10): Reality 01 never reaches a Heroic row.
- A run-history screen: undo lives on the hub's last-settlement row until a log screen exists.
- Any `packages/engine` or `packages/content` change.
- Re-running 06's Playwright journey; 07 adds its own loss journey and leaves 06's as it is.

### Seams this ticket leaves for 08 and later

- **08 (Recruit).** A victory is `settledEvents(run)` whose detail `outcome` is `"win"`; everything else — slots, tiers,
  candidates — reads that. An undone victory is not in `settledEvents`. No cleared flag is written, so 08 cannot
  double-count one.
- **Selling.** A Looted Asset (`source: "loot"`) returns to its bucket by `(aspect, cardTier)`; a held Tech never does,
  because it is not an Asset.
- **Achievements.** The achievement blocks count cleared DZs and completed modular sets; they read the same
  `SettlementDetail` and `settledEvents`.
- **A history screen.** It would render `history` and `shared.rolls` together; undo already carries what it needs.

## Comments

### 2026-12-09 — plan settled with the owner

Two rounds. The first asked the boundary and the rule questions; the owner then reported ticket 06 implemented, so the
second re-read the tree (`e62490efc`) and asked only what changed.

**Fact-finding done while planning**

- 06's `settleEncounter` returns `{ kind: "loss" }` untouched and keeps `activeAttempt` "for ticket 07"; `aftermathOf`
  carries `cleared: true` hard-coded; `SettlementDetail` has no `outcome`.
- 05 already built the modular data and the pair: `MODULAR_TIER_REWARDS`, `MODULAR_SET_TIERS` (rulebook pp. 9A–9B),
  `rewardModularSetsOf` (two highest), `modularRewardFor`, and `rewardModularSetIds` on the attempt, with `launchCheck`
  capping it at two. 07 therefore invents no tier table.
- `GameSummary.feats` carries `minionsDefeated: number` only, so the health bands are unreachable from it;
  `characterDefeated` carries `cardId`, so health is readable from `@mc/content` once the cards are named. That is why
  `record-feats.ts` is widened rather than re-implemented.
- The eight Tech cards are `27182a`–`27189a`: Basic, `permanent`, `deckLimit: 1`, each with a `flipSide` whose traits
  include `ENHANCED`. The engine already turns a granted copy over at setup (`CampaignSeatInput.grantFaces`, whose own
  comment cites "MC27 p. 22's Enhanced side"), so an Enhanced Tech needs no engine change.
- 1-health minions exist (`M.U.S.I.C.`, `51034`), so the band table's gap at 1 is real, not theoretical.
- The owner's rulebook transcription carries the in-play counters, the loss row and the shop-reset sentence; the
  rulebook itself has no text layer, so each page is re-read at implementation.

**Recorded in**

- `docs/endeavor-glossary.md` — `Loss row`, `Tech display`, `Enhanced Tech`, `Void Encounter`, `Debrief`; `Aftermath`'s
  `_Avoid_` line clarified so the rulebook's debrief is not confused with the screen.
- This ticket — the tables above, the schema and the step-by-step settlement.

### 2026-12-09 — implemented

The package and the client both landed, with the schema bump the plan asked for.

**Where it is**

- `packages/endeavor`: `data/lossRewards.ts`, `data/tech.ts`, `rules/minions.ts`, `rules/tech.ts`, `rules/debrief.ts`;
  `rules/settlement.ts` (the outcome branch, the drop enumeration, the Tech offers, commit's new effects, undo and the
  Aftermath's new lines), `rules/events.ts` (`settledEvents`, `latestSettlement`, `withUndoEvent`), `rules/deck.ts`,
  `rules/launch.ts`, `rules/problems.ts`, `run/types.ts` (schema 6) and `run/suitUp.ts`.
- `packages/client`: `engine/record-feats.ts` and `engine/game-summary.ts` (the declared divergence: `defeatedMinions`,
  `SUMMARY_VERSION` 8), `scenes/game-over.ts` (the game's facts), the Aftermath page model/element/styles and scene (the
  new line sources and the Tech chooser), the hub page model/element/styles and scene (the debrief and Undo), the
  English keys (Spanish keeps the mode's sanctioned gap).
- Tests: 40 new package tests (bands, the Tech data and lifecycle, the loss rows, the debrief gate, undo, the
  modular/minion/side-scheme drafts and the void), the widened feat-fold test, the Aftermath/hub page models, the
  headless loss lifecycle (settle → tech → commit → reload → debrief → undo) and one Playwright void journey.

**Small departures from the plan, each deliberate**

- `performDebrief(run, restock)` takes no timestamp: it appends no event, so the clock would be unused.
- A 1-health minion is kept in the draft's own `unbandedMinions` list instead of a fake `nothing` drop, so its defeat is
  named without inventing a roll.
- `settleEncounter` refuses `invalid_game_facts` when a credited card is not a minion; the client refuses a summary older
  than version 8 before it gets that far.
- The browser journey covers the **void** (a concession is deterministic); the loss row, the Tech choice and undo are
  driven headlessly, because a real loss needs a contrived board.

### 2026-12-09 — the browser journey found the void write missing

Running `e2e/endeavor-void.spec.ts` for the first time showed the void was **never stored**: `Game over`'s
`#settleEndeavor` returned `"void"` from `settleEncounter` without saving `settleEncounter`'s returned run, so the attempt
stayed on the record and no `settle` event was written. Both void branches now save the returned run (the first attempt
and the conflict retry) and report `"failed"` if that write does not land. The spec also compares the roll log against a
baseline taken _after_ the launch rather than before the restock, and the settlement journey reads its "Drop Zone cleared"
chip before the drop loop scrolls it out of view.
