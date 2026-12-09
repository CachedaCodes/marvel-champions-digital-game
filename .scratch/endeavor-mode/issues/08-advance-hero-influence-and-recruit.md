# 08: Advance H.E.R.O. progression and Recruit a Tier-B hero

**What to build:** Winning the three Tier-C Drop Zones advances an Agent's H.E.R.O. document, reveals shared candidates, and lets the Agent Recruit a Tier-B hero into Reality 01.

**Blocked by:**

- 05 — Show the Reality map and launch DZ-1 through DZ-3
- 06 — Settle a DZ victory and show Aftermath

**Status:** resolved

- [x] Every implemented hero has a reviewed, curated Hero Tier; the Endeavor rulebook's original 31 assignments remain unchanged.
- [x] A qualifying victory marks one Influence Slot for the Agent in the current Reality and Hero Tier.
- [x] Completing an eligible slot uses the run's seeded RNG to reveal a hero from the next Hero Tier into the shared Candidate Pool, or offers the rulebook's tier-appropriate Loot Drop alternative when allowed.
- [x] The player can inspect the shared Candidate Pool and Recruit one eligible candidate when all three Tier-C slots are marked.
- [x] A Recruit consumes the selected hero, writes it into the next Hero-Tier cell of the same Reality and locks it to that Reality.
- [x] Unchosen candidates return to the Influence Deck as the rules specify; the shared pool and the run history remain consistent after reload.
- [x] A headless lifecycle test verifies three Tier-C wins, the reveal/choice path, Recruit, Hero Lock and deterministic replay.

## Plan

_Decisions settled with the owner across two rounds on 2026-12-09. Tickets 04, 05, 06 and 07 have all landed
(`e62490efc`, then `241d02c1b` for 07, record schema 6), so the seams below are read from the code rather than from the
design document's projection. The two seams 07 left for this ticket are exactly the ones used here: `settledEvents`
filters out undone settlements, and a victory is one of those whose detail's `outcome` is `"win"`._

### What 04, 05, 06 and 07 hand this ticket

| Already there                                                                                                                                                                               | Where                                                 | What 08 does with it                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `INFLUENCE_SLOTS` (12 slots: 3 per tier, the printed `DZ 4/5` and `DZ 9/10` middle slots), `influenceTierOf(dz)`, `RealityDropZone.tier`                                                    | `data/realities.ts`                                   | Uses them; invents no slot table and no hybrid DZ                                                                                                            |
| `settledEvents(run)` and `SettlementDetail.outcome` (07, landed)                                                                                                                            | `rules/events.ts`, `run/types.ts`                     | The only victory record: 07's helper already filters undone settlements. Every marked slot is derived from it; no cleared flag and no per-Agent slot boolean |
| `pendingSettlement` draft (`outcome`, `xp` lines, `drops`, `tech`, `unbandedMinions`), `settleEncounter` (answers `kind: "draft"`), `commitSettlement`, `aftermathOf`, the Aftermath screen | `rules/settlement.ts`, `scenes/endeavor/aftermath/**` | Widens the draft with influence awards only on `outcome === "win"`, resolves them in the Aftermath, carries unresolved ones onto the run                     |
| `debrief` + `performDebrief` (07)                                                                                                                                                           | `rules/debrief.ts`, `run/types.ts`, `rules/launch.ts` | A win's commit owes a Restock and `launchCheck` refuses until it is performed; 08's multi-win lifecycle test performs it between wins                        |
| `EndeavorAgent` (identity, deck, XP, assets), `shared` (pool, shop, RNG, rolls)                                                                                                             | `run/types.ts`                                        | Adds `heroDocument` per Agent, `influenceDeck` + `candidates` shared, `pendingInfluence` on the run                                                          |
| `HERO_TIERS` (31), `tierCHeroesOf`, Suit-Up, `startingDeckFor`                                                                                                                              | `data/heroTiers.ts`, `run/suitUp.ts`                  | Extends the table to every hero deck, builds the influence deck, writes the starting heroes into R-01/C                                                      |
| The `mc-endeavor-*` page/route pattern, the router, the campaign frame                                                                                                                      | `views/endeavor/**`, `router/**`                      | Adds the H.E.R.O. page and one hub action                                                                                                                    |
| The undo rule `settlement_not_latest` (07)                                                                                                                                                  | `rules/settlement.ts`                                 | An influence choice resolved before commit rides the `settle` event and is reversed; one resolved after commit appends an event and closes the window        |

### The rules this ticket applies, and where they come from

The rulebook v2.2 is image-only; pages were read by rendering them, as tickets 02, 03, 05, 06 and 07 did. The owner's
transcription is a cross-check, never the authority. The H.E.R.O. document itself is printed pp. 9A–9B; the blank sheet
is the Agent #1 Log Sheet (p. 9A).

| Question                               | Source                                      | Decision                                                                                                                                                                                                                                                                                                                 | Page     |
| -------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| When does a win mark a checkbox?       | Endeavor rulebook v2.2, H.E.R.O. doc        | One checkbox per completion, if a checkbox matching the DZ above it is still unchecked. The DZ's own slot is filled first; a repeat of a DZ whose own slot is full fills the printed shared middle slot (`DZ 4/5` in Tier B, `DZ 9/10` in Tier S). Tier C and Tier A have no shared slot, so there a repeat never marks. | p. 7, 9A |
| Does a repeat award progress?          | same, "Farming runs"                        | Only while a matching checkbox is still unchecked. A completion with no matching unchecked box is a farming run and marks nothing.                                                                                                                                                                                       | p. 8     |
| Who marks?                             | same, "Agent #1 Log Sheet"                  | Both Agents. Each has their own H.E.R.O. document and both play the Encounter, so a win fills the same slot in both documents, resolved Agent 1 then Agent 2.                                                                                                                                                            | pp. 7–8  |
| What does the checkbox reveal?         | same, H.E.R.O. doc                          | One hero from the **next** Hero Tier: C→B, B→A, A→S, S→C of the following Reality.                                                                                                                                                                                                                                       | p. 9A    |
| What is the Loot alternative?          | same, H.E.R.O. doc                          | L-2 for a Tier-C checkbox, L-3 for Tier B, L-4 for Tier A, L-5 for Tier S. Allowed only once at least one hero influence card has been collected for that tier (a candidate of the target tier in the shared pool).                                                                                                      | p. 7, 9A |
| Where does a Recruit go?               | same, H.E.R.O. doc                          | After all 3 checkboxes of a cell, write one collected hero into the **next tier cell of the same Reality**; a Tier-S recruit goes into the next Reality's Tier-C cell.                                                                                                                                                   | p. 7     |
| What happens to the unchosen?          | same, H.E.R.O. doc                          | The recruited hero is consumed; every other collected hero returns to its **own tier's** influence deck.                                                                                                                                                                                                                 | p. 7     |
| Is a recruited hero tied to a Reality? | same, "Heroes are locked to realities"      | Yes. A hero may only encounter Drop Zones inside the Reality it was recruited in, until sent on leave (a later ticket).                                                                                                                                                                                                  | p. 8     |
| What about the starting heroes?        | same, H.E.R.O. doc + "Hero influence decks" | Suit-Up writes each starting hero into R-01/Tier C and removes it from the influence deck. The deck is shared, one copy of each hero.                                                                                                                                                                                    | pp. 7–8  |
| What if a tier's deck runs out?        | same, "Hero influence decks"                | Shuffle all heroes together and reset. **Deferred**: the slice cannot exhaust a tier (8 Tier-B heroes against at most 6 Tier-C checkbox reveals), so the draw refuses loudly with a named problem instead of guessing.                                                                                                   | p. 8     |
| What is a recruit in this slice?       | owner, 2026-12-09                           | A record and a Hero Lock only. The launched Encounter still seats the Agent's Suit-Up identity and deck; switching to a recruited hero's identity/deck is a later ticket. `playableHeroesOf` and `lockedRealityOf` are exposed for it.                                                                                   | —        |
| How is the tier table extended?        | owner, 2026-12-09                           | The rulebook's 31 assignments are unchanged. The 40 uncatalogued hero decks take the owner's list: S→S, A→A, B→B, C/D/F→C. The 6 heroes the list does not name default to B, marked for review.                                                                                                                          | —        |
| Is the current Reality/tier stored?    | owner, 2026-12-09                           | No. Both are derived from the documents and the win log, so a pointer cannot desync from the matrix.                                                                                                                                                                                                                     | —        |

### The Hero Tier table (schema data)

73 hero identities exist. Ironheart's `29001a`/`29002a`/`29003a` are one hero deck (`progressingIdentity`), so the
influence deck holds `29001a` and the table has one entry per **hero deck**: 71 in total. The rulebook's 31 stay exactly
as they are; the list below is applied only to the 40 decks with no rulebook tier. The list also grades some of the 31
differently (Ghost-Spider C, Adam Warlock C, Spectrum C, Quicksilver C, …); those grades are deliberately ignored and a
test pins the 31.

| Hero deck             | Identity | List grade | Endeavor tier | Note                                                       |
| --------------------- | -------- | ---------- | ------------- | ---------------------------------------------------------- |
| Ironheart             | `29001a` | S          | S             | base identity; `29002a`/`29003a` are its versions          |
| Spider-Ham            | `30001a` | S          | S             |                                                            |
| Cyclops               | `33001a` | S          | S             |                                                            |
| Storm                 | `36001a` | S          | S             |                                                            |
| Cable                 | `40001a` | S          | S             |                                                            |
| X-23                  | `43001a` | S          | S             |                                                            |
| Bishop                | `45001a` | S          | S             |                                                            |
| Maria Hill            | `50001a` | S          | S             |                                                            |
| Magneto               | `49001a` | A          | A             |                                                            |
| Psylocke              | `41001a` | A          | A             |                                                            |
| Wolverine             | `35001a` | A          | A             |                                                            |
| Hulkling              | `56029a` | A          | A             |                                                            |
| Magik                 | `45030a` | A          | A             |                                                            |
| Tigra                 | `56001a` | A          | A             |                                                            |
| Black Panther (Shuri) | `51001a` | A          | A             | alter ego Shuri; the core `01040a` is T'Challa and stays B |
| Angel                 | `42001a` | A          | A             |                                                            |
| Phoenix               | `34001a` | A          | A             |                                                            |
| Deadpool              | `44001a` | B          | B             |                                                            |
| Domino                | `40037a` | B          | B             |                                                            |
| Winter Soldier        | `54001a` | B          | B             |                                                            |
| Wonder Man            | `58001a` | B          | B             |                                                            |
| Nick Fury             | `50034a` | B          | B             |                                                            |
| SP//dr Suit           | `31001a` | B          | B             |                                                            |
| Silk                  | `52001a` | B          | B             |                                                            |
| Nova                  | `28001a` | B          | B             |                                                            |
| Colossus              | `32001a` | B          | B             |                                                            |
| Shadowcat             | `32030a` | B          | B             |                                                            |
| Hercules              | `59001a` | B          | B             |                                                            |
| Gambit                | `37001a` | C          | C             |                                                            |
| Nightcrawler          | `48001a` | C          | C             |                                                            |
| Iceman                | `46001a` | C          | C             |                                                            |
| Rogue                 | `38001a` | C          | C             |                                                            |
| Jubilee               | `47001a` | D          | C             | D collapses into C                                         |
| Falcon                | `53001a` | D          | C             | D collapses into C                                         |
| Daredevil             | `60001a` | unlisted   | B             | unranked default; review                                   |
| Echo                  | `60037a` | unlisted   | B             | unranked default; review                                   |
| Jessica Jones         | `61001a` | unlisted   | B             | unranked default; review                                   |
| Luke Cage             | `62001a` | unlisted   | B             | unranked default; review                                   |
| Elektra               | `63001a` | unlisted   | B             | unranked default; review                                   |
| Iron Fist             | `64001a` | unlisted   | B             | unranked default; review                                   |

Consequences, all deliberate:

- **Suit-Up's Tier-C roster grows from 8 to 14** (the rulebook's 8 first, then the 6 extensions in table order). The
  Suit-Up page, its page model, `TIER_C_ROSTER`'s comment and the tests must accept 14 tiles; the Playwright flow's
  specific hero stops still work.
- The influence deck at Suit-Up is one copy of every hero deck except the two chosen: Tier C 12, Tier B 25, Tier A 17,
  Tier S 15 (69 cards). The deck's order is the table's order, rulebook entries first, so a fixed seed draws the same
  hero.
- `HERO_TIERS` gains `source: "extension"` entries and a `note` recording the list grade (or `unranked default`) so the
  table is auditable. `heroTierOf` keeps answering by identity; a test walks `PLAYABLE_CARDS`, groups a progressing
  identity by its `versions[0]`, and fails when any hero deck has no tier.

### The record, schema 7

`07` landed at schema 6 and kept `ENDEAVOR_MODE_VERSION` at `"2"`. This ticket changes the mode's **data** (the tier
table changes the influence deck's composition), so the mode version moves to `"3"`; a run written against "2" is
deleted by the service's existing check, per the owner decision. The record moves 6 → 7.

```ts
// run/types.ts

/** One cell of an Agent's H.E.R.O. document. The three checkboxes are derived from wins, not stored. */
export interface HeroCell {
  /** The starting hero at R-01/Tier C, or the hero recruited into this cell. */
  readonly recruit: CardId | null;
}

export type HeroDocument = Readonly<Record<RealityNumber, Readonly<Record<InfluenceTier, HeroCell>>>>;

/** A revealed but unrecruited hero. The pool is shared by both Agents. */
export interface Candidate {
  readonly identityCardId: CardId;
  /** The hero's own tier, which is the cell's next tier (a Tier-C slot reveals a Tier-B hero). */
  readonly tier: InfluenceTier;
  readonly revealedBy: AgentId;
  /** The settle event that earned the checkbox, once committed; null while still a draft. */
  readonly settlement: number | null;
  /** Where it was revealed, for provenance. */
  readonly source: { readonly reality: RealityNumber; readonly tier: InfluenceTier; readonly slot: 1 | 2 | 3 };
}

/** The unrevealed hero decks, one list per tier, in table order. Shared by both Agents. */
export interface InfluenceDeck {
  readonly byTier: Readonly<Record<InfluenceTier, readonly CardId[]>>;
}

export type InfluenceChoice = "reveal" | "loot";

/**
 * One influence checkbox a win filled, and the choice it earned. It lives on the Settlement draft until the commit;
 * a both-options award left unresolved at commit moves to `run.pendingInfluence`.
 */
export interface InfluenceAward {
  readonly agent: AgentId;
  readonly reality: RealityNumber;
  /** The cell whose checkbox was crossed: the DZ's tier. */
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

/** A pending award after commit: the same award plus the settle event it belongs to. */
export interface PendingInfluence extends InfluenceAward {
  readonly settlement: number;
}

export interface EndeavorAgent {
  // …unchanged
  readonly heroDocument: HeroDocument;
}

export interface EndeavorShared {
  // …unchanged
  readonly influenceDeck: InfluenceDeck;
  readonly candidates: readonly Candidate[];
}

export interface EndeavorRun {
  // …unchanged
  /** Both-option awards a committed win left for the H.E.R.O. page. */
  readonly pendingInfluence: readonly PendingInfluence[];
}

/** 06/07's draft gains one section. */
export interface EndeavorSettlement {
  // …unchanged
  readonly influence: readonly InfluenceAward[];
}

/** 07's detail gains what undo needs to reverse a reveal. */
export interface SettlementDetail {
  // …unchanged
  readonly influence: readonly InfluenceAward[];
}
```

`RunEvent.kind` gains `"influence" | "recruit" | "influence-return"`; `RunEvent.detail` gains:

```ts
export interface InfluenceDetail {
  readonly settlement: number;
  readonly reality: RealityNumber;
  readonly tier: InfluenceTier;
  readonly slot: 1 | 2 | 3;
  readonly choice: InfluenceChoice;
  readonly identityCardId?: CardId;
  readonly lootTier?: LootTier;
}

export interface RecruitDetail {
  readonly reality: RealityNumber;
  readonly completedTier: InfluenceTier;
  readonly targetTier: InfluenceTier;
  readonly identityCardId: CardId;
}

export interface InfluenceReturnDetail {
  readonly tier: InfluenceTier;
  readonly identityCardIds: readonly CardId[];
}
```

`Suit-Up` seeds `heroDocument` with all 24 cells empty, then writes each Agent's starting hero into `R-01/C`;
`influenceDeck` from the table minus the two chosen; `candidates: []`; `pendingInfluence: []`.

### The rules module

`rules/influence.ts` (new) is the whole H.E.R.O. layer. It is pure: no clock, no storage, no game state; the caller
saves the run it returns.

**Marking, derived from the win log.**

- `markedSlotsOf(run, reality, tier): readonly boolean[]` replays `settledEvents(run)`'s wins for that Reality and tier
  in event order. For each win it takes the slots whose `dzs` include the DZ: the specific slot first, then the shared
  slot (the one with two `dzs`). A win with no unchecked matching slot marks nothing. The result is the 3 checkboxes the
  page draws, and it is the same for both Agents because both play the same wins.
- `slotForWin(run, { reality, dz })`: the same replay plus the candidate win, returning `{ tier, slot } | null`. This is
  what `settleEncounter` asks before creating an award, and it is idempotent: the draft is computed once, and the
  commit's `settle` event is what makes the mark visible afterwards.
- Because the mark is derived, an undone win disappears from `settledEvents` and unmarks the slot. No cleared flag, no
  double count.

**The award.**

- `awardForWin(run, { reality, dz, agent })` returns an `InfluenceAward` or null. The target tier is
  `nextInfluenceTierOf(tier)` (C→B, B→A, A→S, S→C of the next Reality). The options are:
  - `["reveal"]` when the target tier's deck has at least one hero;
  - `["reveal", "loot"]` when it has one **and** `candidates` holds at least one hero of the target tier (the rulebook's
    "at least one hero influence card has been collected for that tier");
  - `["loot"]` when the deck is empty but a target-tier candidate exists;
  - a refusal (`influence_deck_empty`) when neither is possible; the reset is deferred and must never be guessed.
- A forced reveal (`["reveal"]`) is drawn in `settleEncounter`, after the DZ drops, Agent 1 then Agent 2. A
  both-options award waits for the Aftermath. A `["loot"]`-only award is resolved as loot at settle time (the drop is
  appended and rolled then, with no player choice).
- `drawInfluence(run, award)` uses `drawPosition(rng, deck.length)` — one draw, exactly as the shop does — removes the
  hero from `influenceDeck.byTier[targetTier]` immediately (so the second Agent's draw cannot pick it), and appends a
  roll: `purpose: "influence:reveal:<tier>"`, `value: position`, `result: "<hero name> (Tier <tier>)"`. The award's
  `resolution` records the hero and the index. Nothing else advances the stream. Removing the hero at draw time is what
  keeps the deck honest; the commit only adds the candidate to the pool.
- `chooseInfluence(run, award, choice, at)` (the draft's award, identified by Agent and slot):
  - `reveal` → `drawInfluence`, recorded on the draft's award.
  - `loot` → appends one drop to the draft with `source: "influence"`, `lootTier: INFLUENCE_LOOT_TIER[tier]` (L-2, L-3,
    L-4, L-5), rolls its D6 and Aspect Roll with the same helpers, and logs
    `loot:influence:<nodeId>:<n>`. The existing drop resolution then owns it.
  - Neither choice appends an event before the commit: the commit's `settle` event carries the awards, so undo stays
    able to reverse them. A choice made **after** commit goes through `resolvePendingInfluence`, which appends one
    `influence` event and closes the undo window.
- `INFLUENCE_LOOT_TIER: Record<InfluenceTier, LootTier>` lives in `data/realities.ts` beside `INFLUENCE_SLOTS`, with the
  printed page in its comment.

**Recruiting.**

- `recruitHero(run, { agent, reality, completedTier, identityCardId }, at)`:
  - all 3 slots of `completedTier` must be marked (derived);
  - the target cell is `nextInfluenceCellOf(reality, completedTier)` — C→B, B→A, A→S, S→the next Reality's C — and must
    be empty;
  - the candidate must be in `shared.candidates`, its `tier` must equal the target tier, and the hero must not appear in
    either Agent's document in any Reality (Hero Lock);
  - the hero is written into the target cell, removed from `candidates`, and one `recruit` event is appended.
- `returnUnchosen(run, reality, completedTier, at)` runs after a recruit. It returns the **target tier's** remaining
  candidates to `influenceDeck.byTier[targetTier]` only when every Agent whose `completedTier` cell is complete has a
  recruit in the target cell. This is the two-Agent adaptation of the printed "after a Recruit, the unchosen return":
  returning on Agent 1's recruit would delete Agent 2's options from the shared pool. It appends one
  `influence-return` event listing the heroes returned.
- `playableHeroesOf(run, agent, reality)`: every non-null recruit in that Reality's four cells. `lockedRealityOf(run,
  identityCardId)`: the Reality where either Agent has it. The starting heroes are therefore locked to R-01 too.
- `progressOf(run, agent)`: `{ reality, tier, step: "play" | "recruit" | "complete" }`, derived: the first Reality with a
  missing recruit; the first tier whose slots are not full, or, when they are full and the next cell is empty, the
  pending recruit. The HERO page highlights it; the map keeps ticket 05's R-01 DZ-1..3 gate.

**Problems** (`rules/problems.ts`): `influence_slot_not_marked`, `influence_choice_not_offered`,
`influence_deck_empty`, `candidate_not_available`, `candidate_tier_mismatch`, `recruit_cell_occupied`,
`hero_already_recruited`, `influence_pending`. Every refusal leaves the run untouched.

### The settlement seam

`rules/settlement.ts` changes, in the order a game goes through it:

1. **`settleEncounter`** — it answers `kind: "draft"` (with `draft.outcome`), not a win arm. Only when `draft.outcome
   === "win"` does it compute `slotForWin` for the attempt's Reality and DZ, after 07's DZ/modular/minion drops. When it
   returns a slot, create one award per Agent, Agent 1 then Agent 2. Forced reveals are drawn now; both-option awards
   wait. The awards are stored on the draft (`pendingSettlement.influence`), so a reload never draws again. The existing
   drops' order is unchanged; the influence draws follow them, and the draft's `rolls` range is closed **after** the
   awards, so the Aftermath's range covers them. An influence loot drop appends at `n = drops.length + 1`, so
   `SettlementDrop.n`'s "1..6" comment becomes "in draw order".
2. **`chooseInfluence`** — the Aftermath's two buttons; updates the draft's award (and appends the influence drop on
   loot). Saves through the ordinary conditional write, so a reload after choosing keeps the choice.
3. **`commitSettlement`** — for each resolved award: add the hero to `shared.candidates` with its `revealedBy` and the
   new settle event's `n` (the deck already lost it at draw time); loot drops are already in `drops` and are applied by
   the existing loop. For each unresolved award: move it to `run.pendingInfluence` with `settlement: n`. The `settle`
   event's `SettlementDetail` carries the awards, so 07's undo can reverse them. 07's `debrief` and Tech handling stay
   exactly as they are.
4. **`aftermathOf`** — adds `influence: readonly InfluenceAward[]` and the slot/target-tier labels the page needs. The
   `cleared` chip is already `outcome === "win"` (07); the influence line names the checkbox.
5. **`undoLatestSettlement`** — reverses a reveal by removing its candidate and reinserting the hero at `deckIndex`;
   reverses a loot drop through the existing Asset undo; clears any `pendingInfluence` entries for the settlement. The
   roll log stays advanced (07's rule: a draw is never unmade). An influence choice resolved **after** commit appends an
   `influence` event, so the settlement is no longer the latest event and 07's undo refuses it — documented in the
   ticket and the page.

07's commit also sets `debrief`, and `launchCheck` refuses `debrief_pending`; any flow that launches again — the
lifecycle test included — must call `performDebrief(run, true)` first (a win cannot skip the Restock). The Aftermath
exit and the H.E.R.O. page do not change that gate.

`rules/drops.ts` (extracted from `settlement.ts`, no behaviour change) owns the drop primitives — roll a drop, open its
bucket against the run plus earlier picks, name an Aspect, take a card. The settlement draft and a post-commit pending
influence loot both use them; the latter needs the card picker on the H.E.R.O. page.

### The Aftermath

- The page model gains an influence section: per Agent, the checkbox (Reality, tier, slot), the target tier, the
  options, and the resolution (the revealed hero's name and tier, or the L-2…L-5 drop). The forced reveal is shown as a
  result, not a button.
- A both-options award shows two buttons, "Reveal a hero" and "Take an L-2 drop" (the tier's printed tier). The screen
  calls `chooseInfluence` and saves; the reveal appears in the section, the loot appears in the existing drops list and
  is resolved like any other drop.
- Leaving the Aftermath commits. Any unresolved both-option award becomes a `pendingInfluence` entry; the page says it
  can be finished in the H.E.R.O. document. A loot drop appended by an influence choice is part of the draft and must be
  resolved before the existing commit allows leaving, exactly like the DZ drops. The commit also sets 07's owed
  `debrief`; the next launch waits for `performDebrief`, and the H.E.R.O. page is still reachable in between.
- New wording: `endeavor.aftermath.source.influence` (a line), `endeavor.aftermath.dropSource.influence` (a drop),
  `influenceLine`, `influenceReveal`, `influenceLoot`, `influencePending`. English only.

### The H.E.R.O. page

- Route `/endeavor/hero`, scene key `EndeavorHero`, start data `{ runId }`, exactly the pattern of the map/deck screens.
- Page model (`scenes/endeavor/hero/page-model.ts`):
  - two Agent documents, switchable;
  - the 6 Reality × 4 Tier matrix with the 3 derived checkboxes per cell, the recruit's name, and the cell's target
    tier;
  - the current Reality/tier and the next step ("Play DZ-2", "Recruit into Tier B", "Reality complete");
  - the shared Candidate Pool with each hero's tier and who revealed it;
  - the `pendingInfluence` awards and their choices;
  - recruit eligibility: the completed cell, the target tier, the eligible candidates, and the Hero Lock note.
- Page (`views/endeavor/mc-endeavor-hero-page/**`): the campaign frame, Agent toggle, matrix, pool, recruit dialog,
  pending-influence dialog (the same card picker the Aftermath uses), and the way back to the hub. Taps through
  `mc-button`/`onTap`, `data-stop` on every control, no run state in the element.
- Screen (`scenes/endeavor/hero/screen.ts`): load by id, `recruitHero`, `chooseInfluence`, conditional saves, the same
  busy/error/failure handling as the hub.
- Hub: one "H.E.R.O." action that navigates with the run id. The Aftermath can link to it.
- i18n keys under `endeavor.hero.*` and `endeavor.hub.heroAction`.

### The headless lifecycle test

One fixed-seed test drives the public flow, using the real settlement helpers (06/07's synthetic `launchEncounter` +
`settleEncounter` path is the existing precedent; it does not need a played game):

1. `suitUp` Black Widow (Aggression) + Hulk (Protection), seed `4242`. Assert R-01/C holds each starting hero, both
   heroes are absent from the influence deck, and the deck sizes are C 12 / B 25 / A 17 / S 15.
2. Win DZ-1, resolve the draft, commit, then perform the owed debrief with `performDebrief(run, true)` — a win cannot
   skip the Restock, and `launchCheck` refuses `debrief_pending` until it is done. No Tier-B candidate exists, so both
   awards are forced reveals: two Tier-B candidates, two `influence:reveal:B` rolls, one marked slot in each Agent's
   R-01/C.
3. Win DZ-2 (after the debrief). Both options are now offered. Agent 1 reveals (a third Tier-B candidate); Agent 2 takes
   the L-2 drop (one `source: "influence"` drop, rolled and resolved). Assert the rolls and the pool.
4. Win DZ-3 (after the debrief). Both take the L-2 drop. Assert all 3 Tier-C checkboxes are marked for both Agents and
   the cell reports "recruit into Tier B".
5. Recruit: Agent 1 and Agent 2 each take one eligible Tier-B candidate into R-01/B. Assert consumption, the two B
   cells, the unchosen Tier-B candidates returned to the deck, and Hero Lock (`lockedRealityOf` is R-01; a recruit of
   the same hero into R-02 is refused).
6. Persist through `MemoryEndeavorStorage`, reload, and assert the same document, pool, deck and history. Run the same
   seed and the same choices twice and assert byte-identical roll logs and candidate order.
7. Win DZ-1 again after Tier C is full (and after the debrief): no mark, no award, no RNG draw (a farming run).
8. A loss (07) marks nothing and creates no award; its debrief may be skipped.

Unit coverage beside it: the shared middle slot in Tier B (DZ-4, DZ-5, then a repeat of either fills `DZ 4/5`); the
S→next-Reality-C target; the loot gate (no target-tier candidate → no loot option); the empty-deck refusal; a recruit
with an A candidate into a B cell refused; a second recruit into an occupied cell refused; the deferred return when only
one Agent has recruited.

### The browser journey

Extend `packages/client/e2e/endeavor-settlement.spec.ts` after its DZ-1 win: the Aftermath shows the forced reveal, open
the H.E.R.O. document, see R-01/Tier C marked and the revealed candidate, reload and see both. A full three-win recruit
in the browser would mean two more played games and minutes of runtime; the three-win path stays in the headless test.
If a browser recruit is wanted later, add a seeded fixture rather than a third game.

### Brief A — the package (one agent)

- **`data/heroTiers.ts` + test** — the 40 extensions with their `note`, `source: "extension"`; the one-entry-per-hero-deck
  grouping (`progressingIdentity.versions[0]`); the 31 unchanged; `tierCHeroesOf` returning 14 C heroes; the influence
  deck helper (`heroDecksByTier`) in table order.
- **`data/realities.ts` + test** — `INFLUENCE_LOOT_TIER`, `nextInfluenceTierOf`, `nextInfluenceCellOf`,
  `slotsMatchingDz` (or the equivalent small helpers) beside `INFLUENCE_SLOTS`; no second slot table.
- **`run/types.ts`** — the shapes above; schema 7; mode version `"3"`; `RunEvent` kinds and details.
- **`run/suitUp.ts` + test** — the initial document, the deck, the starters written into R-01/C and removed from the
  deck; the new fields seeded.
- **`rules/influence.ts` + test** — marking, awards, reveal, loot, recruit, return, lock, progress.
- **`rules/drops.ts`** — the extracted drop primitives.
- **`rules/settlement.ts` + tests** — awards on the draft, `chooseInfluence`, commit, `aftermathOf`, undo.
- **`rules/problems.ts`**, **`rules/events.ts`**, **`index.ts`** — the codes, the events, the exports.
- **Tests** — the unit list above plus the lifecycle test.

### Brief B — the client (one agent, with the repository's Lit-expert brief)

- **`scenes/endeavor/hero.ts`, `hero/screen.ts`, `hero/page-model.ts` + tests** — the H.E.R.O. document screen.
- **`scenes/endeavor/routes.ts`, `scenes/keys.ts`, `router/routes.ts`, `router/install-router.ts`** — `/endeavor/hero`,
  `EndeavorHero`, the route data, the page map.
- **`views/endeavor/mc-endeavor-hero-page/**`, `mc-endeavor-hero-route/**`** — types, element, registration, styles,
  README, element tests.
- **`scenes/endeavor/aftermath/**` + `views/endeavor/mc-endeavor-aftermath-page/**` + `view/endeavor-aftermath-model.ts`**
  — the influence section and the two buttons.
- **`scenes/endeavor/hub/**` + `views/endeavor/mc-endeavor-hub-page/**`** — the H.E.R.O. action.
- **`scenes/endeavor/suit-up/page-model.ts` + `views/endeavor/mc-endeavor-suit-up-page/**`** — 14 Tier-C tiles, no
  eight-hero assumption.
- **`i18n/en.ts`** — the keys.
- **`e2e/endeavor-settlement.spec.ts`** — the extension.
- **Tests** — page models, the screen actions and saves, the element stop order, the Aftermath model, the Suit-Up 14
  roster, the Playwright extension.

### Brief C — review (one agent, with the repository's code-reviewer brief)

Ranked blocker / should-fix / nit against this plan. Specifically check: the 31 rulebook tiers are untouched; one table
entry per hero deck and no separately tiered Ironheart version; every mark derives from `settledEvents` and an undo
unmarks it; both Agents mark and a repeat follows the shared-middle rule; the influence draw advances the RNG exactly
once and logs its purpose; the loot gate is a target-tier candidate; the recruit consumes, writes the next cell, and
refuses a hero already locked to another Reality; the deferred return waits for both Agents; the forced reveal is in
the draft and never redrawn on reload; commit is idempotent; undo reverses a reveal exactly and refuses after a
post-commit choice; the mode version and schema are bumped; no `packages/engine` or `packages/content` change; no screen
holds run state.

### Documentation

- **`spec.md`** — a "Rules settled by ticket 08" table (checkbox matching and the shared middle slot, both Agents, the
  next-tier reveal, L-2…L-5, the recruit target, the return, Hero Lock, the starting heroes, farming, the deferred
  reset, the tier table) with the printed pages; update the "extended Hero Tier table" note with the actual list and
  the 6 unlisted default.
- **`docs/endeavor-mode-design.md`** — §5.4's Agent shape (`heroDocument`, `pendingInfluence`, `influenceDeck`,
  `candidates`), §5.5's determinism (influence draws), §5.8's H.E.R.O. page row, §6 M5's acceptance, §7's hero-tier
  item.
- **`docs/endeavor-glossary.md`** — add "Shared influence slot" (the printed `DZ 4/5` / `DZ 9/10`) and "Influence
  award" if the implementation needs the distinction; the existing terms stay.
- **`docs/adr/`** — none. The tier mapping is a documented house rule and the record-only recruit is a slice boundary;
  both live in the spec and this ticket.

### Verification

- `pnpm --filter @mc/endeavor test`, typecheck, the touched client paths, `oxlint` and `oxfmt`. The full root suite only
  on an idle machine (the RAM limit recorded since ticket 01).
- By hand: create a run; win DZ-1 and see the forced reveal, then restock at the hub's owed debrief; win DZ-2 and take
  the loot; restock; win DZ-3; open the H.E.R.O. document, see the 3 marks and the candidates, recruit for both Agents,
  and see the returned candidates; reload after each step; undo before resolving an award and see the slot and the
  candidate gone, then resolve one and confirm undo now refuses.
- Screenshots at the standing sizes for the H.E.R.O. page and the Aftermath influence section.

### Explicitly not in this ticket

- Influence Deck Reset, On Leave, Mastery Units, achievements and the other five Realities' playable progression.
- Seating a recruited hero (its identity and deck) in an Encounter: recorded, locked and queryable, not played.
- Selling, R&D, trading, aspect unlocking, clearance, a history screen.
- Any `packages/engine` or `packages/content` change.
- The final tiers of the 6 unlisted heroes (default B, pending owner review).

### Open items to confirm while reviewing

- The 6 unlisted heroes' default B.
- Suit-Up's Tier-C roster growing to 14 (the consequence of collapsing the list's C/D/F bands into Endeavor C).
- The pending-influence path after commit and the small drop-helper extraction; the simpler alternative is to require
  the choice before leaving the Aftermath.
- Undo closing once an influence choice is resolved after commit.

## Comments

### 2026-12-09 — plan settled with the owner

Two rounds. The owner answered the seven frontier questions, then replaced the first tier list with the S/A/B/C/D/F
list and said to ignore the earlier one for the heroes the new list does not name.

**Decisions**

- Both Agents mark their own slot for the same win; Agent 1 resolves first.
- Unchosen candidates return only after every Agent with a completed cell for that Reality/tier has recruited.
- The choice lives in the Aftermath, with a persisted pending award the H.E.R.O. page can finish.
- A recruit is a record and a Hero Lock in this slice; seating a recruited hero's deck is a later ticket.
- The new tier list is used only for the 40 uncatalogued hero decks; the rulebook's 31 are unchanged. S→S, A→A, B→B,
  C/D/F→C; the 6 unlisted default to B.
- Influence Deck Reset is deferred; the slice cannot exhaust a tier.
- The current Reality/tier is derived, never stored.

**Fact-finding done while planning**

- The rulebook's H.E.R.O. pages are printed p. 7 (the checkbox rule, reveal/loot, recruit, return), p. 8 (Hero Lock,
  farming, the shared deck, the reset) and the Agent #1 Log Sheet on p. 9A (the tier-to-next-tier and L-2…L-5 chart, the
  `DZ 4/5` and `DZ 9/10` shared middle slots).
- 05 already transcribed `INFLUENCE_SLOTS`, `influenceTierOf` and `RealityDropZone.tier`; 08 must not add a second slot
  table.
- 06's `aftermathOf` already said `cleared: true` with the comment "the Influence Slot mark is ticket 08's line"; 07's
  landed code makes it `outcome === "win"`, adds `settledEvents` (filtering undone settlements), and adds the owed
  `debrief` gate and `performDebrief`, which is the derivation and the between-win step this ticket uses.
- `PLAYABLE_CARDS` holds 73 hero identities; Ironheart's three are one `progressingIdentity` deck; 40 hero decks have no
  rulebook tier.
- The 6 heroes the new list does not name are the Fear No Evil / street-level wave: Daredevil, Echo, Jessica Jones, Luke
  Cage, Elektra and Iron Fist.

**Recorded in**

- This ticket — the tables, the record shapes, the rule module, the settlement and Suit-Up seams, the page, the tests
  and the explicit scope.

### 2026-12-09 — 07 landed; plan checked against it

`241d02c1b`. No approach change. Three concrete adjustments were folded in: `settleEncounter` answers `kind: "draft"`
(so awards are added only when `draft.outcome === "win"`), the draft's `rolls` range is closed after the awards, and
the owed `debrief` / `performDebrief(run, true)` step is now in the lifecycle test and the manual verification.
07's `settledEvents` already filters undone settlements, and its undo's "latest" check confirms the pre-commit choice
must ride the settle detail (no event) while a post-commit choice appends an event. The actual 07 shapes
(`SettlementDrop.source`, `SettlementDetail.outcome`, `EndeavorSettlement.xp`/`tech`/`unbandedMinions`,
`EndeavorAftermath.tech`/`cleared`) fit 08's additions without restructuring; an influence loot drop simply pushes
`SettlementDrop.n` past 6, so its "1..6" comment becomes "in draw order".

### 2026-12-09 — implemented

Landed as record schema 7 / mode version "3". The package gains `rules/influence.ts` (marking derived from
`settledEvents`, `slotForWin`, `awardForWin`, `drawInfluence`, `recruitHero`, `returnUnchosen`, `playableHeroesOf`,
`lockedRealityOf`, `progressOf`), the 40 curated Hero Tier extensions with their list grade, the `nextInfluence*` and
`slotsMatchingDz` helpers beside `INFLUENCE_SLOTS`, and the Suit-Up seeding of both documents and the shared deck (C 12 /
B 25 / A 17 / S 15). `settleEncounter` appends the influence awards to a win's draft, draws forced reveals after the
drops, and closes the roll range after them; `chooseInfluence` answers a both-option award on the draft; the commit adds
the revealed heroes to the Candidate Pool and records the awards on the `settle` event; undo removes the candidate and
reinserts the hero at its deck index.

**Departures from the plan (deliberate):**

- The Aftermath **must** answer a win's influence award before it can commit. `commitSettlement` refuses an unanswered
  award with `influence_pending`, so there is no post-commit pending-award path: this removes `pendingInfluence`, the
  `influence` event kind and the H.E.R.O. page's pending dialog (the plan's own "simpler alternative"). The awards ride
  the `settle` event and undo stays exact.
- A win at Reality 06 Tier S still marks its box but earns no award (there is no next cell); it does not fail the whole
  settlement. Every other empty-deck case refuses with `influence_deck_empty`, as the deferred reset requires.

Tests: `rules/influence.test.ts` (12) and `rules/influence-lifecycle.test.ts` (5) drive the three-win, reveal/loot,
recruit, return, Hero Lock, undo, persistence, deterministic replay, farming and loss paths. Client tests cover the
H.E.R.O. page model/element and the Aftermath influence section; `e2e/endeavor-settlement.spec.ts` now opens the
document after the DZ-1 win and after the reload; both Endeavor journeys now pass in the browser (desktop, one worker).
That run also exposed ticket 07's missing void write, fixed on top (see ticket 07's comment). Full package suite 211
tests; client typecheck and the touched client suites green.
