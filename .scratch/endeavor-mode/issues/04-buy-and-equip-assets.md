# 04: Buy and equip Assets

**What to build:** An Agent can buy an eligible Helicarrier offer — the pool copy leaves its bucket and the XP leaves that Agent — and move owned Assets, its starter package included, between General Assets and its run-owned deck, always inside the deck rules ticket 02 settled.

**Blocked by:** none — 02 is resolved and 03 landed on 2026-12-08 (`0ec582181` … `598f4971b`).

**Status:** resolved

- [x] Buying charges the selected Agent 250 XP for Tier B, 500 XP for Tier A or 1,000 XP for Tier S.
- [x] A purchase is refused if the Agent lacks the XP or has not unlocked the offer's Aspect.
- [x] A successful purchase moves exactly one Asset from its `(Aspect, Card Tier, card id)` pool bucket — the card's own tier, not the space's — into that Agent's General Assets and marks the shop space sold.
- [x] A refused purchase writes nothing: no XP, no pool copy, no space state, no history line.
- [x] Buying one offer does not consume any other Agent's XP or alter that Agent's General Assets.
- [x] The Agent can move an owned Asset between General Assets and their deck.
- [x] Suit-Up deals the 25-card starter package as owned Assets, never taken from the Asset Pool, so a title the pool holds twice can be owned three times once the package copy leaves the deck.
- [x] The run deck is held to 40–50 counted cards, identity and permanents excluded (RRG v1.8 p. 49), keeps the identity set at its printed quantities and never holds more than 3 copies of a title.
- [x] A card enters the deck only if the Agent owns it and its Aspect is Basic, one the Agent has unlocked, or one the hero's own deckbuilding rule allows; buying stays gated by the Agent's unlocked Aspects (Basic is one of them from Suit-Up).
- [x] The deck is legal after every write, and a move that would leave it at 39 or 51 counted cards, or put a fourth copy of a title in it, is refused with a reason.
- [x] The flow refuses to sell, discard or equip a card in a way that would create an unowned copy or corrupt its Asset Pool identity.
- [x] An Agent may remove owned starter cards from the deck down to the 40-card floor to make room for Assets; the identity set never leaves.
- [x] Changes persist after reload and are recorded in the run history.

## Plan

_Decisions settled with the owner on 2026-12-08. They are not open for re-litigation inside this ticket._

### What ticket 03 built, and what this ticket therefore consumes

Ticket 03 landed after this plan's first draft, so the plan is written against what is actually in the tree, not
against 03's checklist. Nothing below re-plans the pool or the shop.

| Fact                                                                                                                 | Where                                              |
| -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| The record is `schemaVersion` 2 / `modeVersion` "2", with `shared { assetPool, shop, rng, rolls }`                   | `packages/endeavor/src/run/types.ts`               |
| The pool is the printed page: 330 entries, 640 listed copies, one bucket per card at `(Aspect, Card Tier, cardId)`   | `src/data/assetPool.ts`, `src/rules/pool.ts`       |
| `takeFromBucket` / `returnToBucket` / `supplyOf`, with floors and ceilings                                           | `src/rules/pool.ts`                                |
| The shop: three spaces, `SHOP_COST` 250 / 500 / 1,000, four states, an offer carrying **both** `tier` and `cardTier` | `src/rules/shop.ts`                                |
| `offeredBucketKeyOf(space)` names the bucket a purchase takes from — the card's own tier, never the space's          | `src/rules/shop.ts`                                |
| Restock reserves nothing, so an offer can be unbuyable: two spaces may draw the same last copy                       | `src/rules/shop.ts`                                |
| `EndeavorService.saveRun` is a whole-record conditional write; a conflict reloads, never overwrites                  | `packages/client/src/endeavor/endeavor-service.ts` |
| `loadRun` / `listRuns` delete a run of another schema or mode version                                                | same                                               |
| The Helicarrier screen exists, with three spaces and no Buy                                                          | `packages/client/src/scenes/endeavor/hub/`         |
| The starter package is 25 **distinct** ids, one copy each, so no package holds two copies of a title                 | `src/data/starterPackages.ts`                      |
| `startingDeckFor` builds signature cards + package and judges the result with the engine's `validateDeck`            | `src/rules/startingDeck.ts`                        |

Two consequences the plan absorbs: the record schema is already **2**, so this ticket's bump is **2 → 3**; and the
engine's `shared.rolls` is a draw log, so this ticket adds a second, event log rather than overloading it.

### Decisions settled with the owner

| Topic                  | Decision                                                                                                                                                                                                                                                                                             |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ownership              | Every owned card is an `OwnedAsset` with a **source**: `"pool"` (bucket-exact `cardTier`) or `"package"` (`cardTier: null`, because no bucket ever held it). Later sources (loot, clearance) join the same union.                                                                                    |
| Where an owned card is | `deckAssets` holds the owned Assets in the deck, `generalAssets` the owned ones out of it. `deck` stays stored and is the aggregate of the signature set plus `deckAssets`, so the game reads one `DeckContents` and nothing is derived at play time.                                                |
| The package is Assets  | Suit-Up deals the 25 package cards as `deckAssets` with `source: "package"` and takes **nothing** out of the pool. The pool keeps its printed quantities.                                                                                                                                            |
| The three Haymakers    | The pool prints two `Haymaker` (Basic C); the Aggression package deals a third. Once it is swapped out, the Agent owns three — two `{01087, "C", "pool"}` and one `{01087, null, "package"}` — and a deck may still hold at most three by title. That is the case the model exists for.              |
| Record version         | `ENDEAVOR_RECORD_SCHEMA` 2 → 3. `ENDEAVOR_MODE_VERSION` stays "2": the catalogue, the packages and the tiers do not change, only the record's shape. An older run is deleted by `loadRun`, never migrated (story 12 stays deferred).                                                                 |
| Buying                 | Refuse unless the space is `offered`, its bucket still has a copy, the Agent has the XP and the offer's Aspect is unlocked. Otherwise: take from the card's own bucket, charge the XP, append the Asset to `generalAssets`, mark the space `sold`, append a run event — one conditional write.       |
| A stale offer          | A purchase whose bucket has run dry (both spaces drew the same last copy) is refused with `pool_exhausted` and writes nothing. The space stays on screen; the Hub greys its Buy from `supplyOf`, and the next Restock clears it.                                                                     |
| Sold state             | A fifth shop space state, `sold`, beside `unrestocked` / `unresolved` / `offered` / `empty`. The glossary's "buying empties it" now says exactly this.                                                                                                                                               |
| Moves                  | Every equip or remove is its own conditional write; there is no draft. Each move must leave the deck legal, so a stored run is never at 39 or 51 counted cards.                                                                                                                                      |
| Run history            | A new `history: RunEvent[]` on the run beside `shared.rolls`: draws stay rolls, decisions become events. Purchases and both deck moves append one entry carrying a caller-supplied `at`.                                                                                                             |
| Refusals               | Typed `{ code, message }` problems (the engine's `DeckProblem` shape), so the Hub and the deck screen can branch on a code and show the message. 03's string-only `ShopOutcome` is left as it is.                                                                                                    |
| Screens                | The Hub gains an explicit Agent choice and Buy per offer, behind a confirmation like Restock's. A new `/endeavor/deck` page (named in the design doc §5.8) is the only deck editor: two Agent tabs, the deck and General Assets, equip/remove, a live counted size and legality line — nothing else. |
| Tests                  | Package tests for the rules, the Hub and deck page-model tests, and the headless lifecycle in `packages/client/src/endeavor/endeavor-service.test.ts` extended through buy → equip → reload. No new Playwright journey; the one journey belongs to the Encounter flow (05/06).                       |

### The ownership model

```ts
export interface OwnedAsset {
  readonly cardId: CardId;
  /** The bucket's Card Tier; null for a package card, which no bucket holds. */
  readonly cardTier: CardTier | null;
  /** Where the Asset came from. Loot and clearance join this union in later milestones. */
  readonly source: "package" | "pool";
}
```

```ts
export interface EndeavorAgent {
  // …unchanged: id, identityCardId, startingAspect, xp, unlockedAspects
  readonly deck: DeckContents; // signature set + deckAssets, kept in step
  readonly deckAssets: readonly OwnedAsset[]; // owned, in the deck (the 25 package cards start here)
  readonly generalAssets: readonly OwnedAsset[]; // owned, out of the deck
}
```

Three invariants, each pinned by a test:

1. `deckOf(agent)` — the signature set at its printed quantities plus `deckAssets` aggregated into lines — equals
   `agent.deck` after Suit-Up and after every move. The signature set is never an `OwnedAsset`: it cannot be removed,
   so no operation can reach it.
2. Every owned Asset is in exactly one of the two lists; nothing is owned by being in the deck alone.
3. No write draws from the run's RNG. Restock remains the only path that advances `shared.rng`, so purchases and deck
   moves never move a seeded roll.

Suit-Up's output changes by one field: `deckAssets` holds the 25 package Assets, `generalAssets` is empty, and
`deck` is unchanged in content (40 cards, or 41 for Valkyrie). The pool is untouched — the owner's Haymaker example
is the acceptance case, and a test asserts the Aggression package's `Haymaker` (`01087`) leaves
`shared.assetPool`'s Basic-C supply at its printed 2.

A package card that is removed from the deck goes to `generalAssets` with `cardTier: null`, so it can never be
returned to a bucket: doing so would push a supply over its printed quantity. Selling is out of scope here; the
refusal is stated now so the later sell ticket reads it.

### Buying an offer

`buyOffer(run, { agent, tier, at })` in `src/rules/shop.ts`, returning `{ ok: true, run }` or typed problems:

| Code                  | When                                                                           |
| --------------------- | ------------------------------------------------------------------------------ |
| `space_not_offered`   | The space is `unrestocked`, `unresolved`, `empty` or `sold`                    |
| `pool_exhausted`      | The offer's bucket has no copy left (another space drew and sold the last one) |
| `not_enough_xp`       | The Agent's XP is below `SHOP_COST[space.tier]`                                |
| `aspect_not_unlocked` | The offer's Aspect is not in the Agent's `unlockedAspects`                     |

The successful path takes one copy from `offeredBucketKeyOf(space)` — the card's own tier, so a fallen S→A offer
takes from the A bucket — charges `SHOP_COST[space.tier]`, appends `{ cardId, cardTier: space.cardTier, source:
"pool" }` to that Agent's `generalAssets`, writes the space as `{ tier, state: "sold" }`, and appends a `purchase`
run event with the bucket key, the cost and the Agent.

Two details 03's review already paid for: the bucket key must come from the offer, never from the space's tier, or a
fallen offer deducts nothing; and two spaces can offer the same card, in which case the first purchase drains the
bucket and the second is refused (`pool_exhausted`).

`shopViewOf` keeps its shape but now reports `sold`, and the Hub labels it. No new RNG: a purchase is a decision, not
a roll.

### Moving Assets, and the run-level deck validator

`src/rules/deck.ts` (new), with `src/rules/startingDeck.ts` exporting `signatureCardsOf(identityCardId)` so the
signature set has one definition:

- `deckOf(agent)` — signature set at printed quantities + `deckAssets` lines; `aspects: [agent.startingAspect]`.
- `equipAsset(run, agent, asset, at)` and `unequipAsset(run, agent, asset, at)` — each refuses unless the Asset is
  in the list the move expects, then rewrites `deck` from `deckOf`, appends an `equip` / `unequip` run event, and
  returns the run. Equipping and "removing an owned starter card" are the same operation seen from two sides: a
  package Asset lives in `deckAssets` and moves to `generalAssets`, exactly like a bought one.
- `validateRunDeck(agent, pool)` — the authority ticket 02 named, used by both moves and by ticket 05:

| Code                    | Rule                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `not_owned`             | The card is neither a signature card nor one of the Agent's owned Assets              |
| `aspect_locked`         | Not Basic, not unlocked, and not allowed by the hero's own deckbuilding rule          |
| `deck_too_small`        | Counted cards < 40 (identity and permanents excluded — RRG v1.8 p. 49)                |
| `deck_too_large`        | Counted cards > 50                                                                    |
| `too_many_copies`       | More than 3 copies of a **printed title** — grouped by title, never by id (03's seam) |
| `identity_set_mismatch` | The identity set is not present at its printed quantities                             |

The Aspect gate reads the hero from card data, not a hardcoded list: Gamora, Adam Warlock and Spider-Woman get their
own `deckbuilding` allowances (ticket 02, rulebook p. 15), and Basic is always allowed because Suit-Up puts `"basic"`
in `unlockedAspects`. The counted size skips the cards the RRG excludes by keyword (`permanent`) and the identity;
every other line counts, an Asset included.

Because each move refuses to leave an illegal deck, `validateRunDeck` runs as an assertion as well as a gate, and the
run on disk is always a legal deck. The engine's `validateDeck` is not used here (one aspect only); ticket 05 runs it
on the assembled seat as the second opinion ticket 02 described.

### Run events

```ts
export interface RunEvent {
  /** 1-based position in the run's event log. */
  readonly n: number;
  /** ISO 8601, supplied by the caller: the package never reads a clock. */
  readonly at: string;
  readonly kind: "purchase" | "equip" | "unequip";
  readonly agent: AgentId;
  /** One line a history or provenance screen can show as it stands. */
  readonly result: string;
  /** Machine-readable detail: the bucket key and cost for a purchase, the card and its source for a move. */
  readonly detail: PurchaseDetail | MoveDetail;
}
```

`EndeavorRun` gains `history: readonly RunEvent[]`, append-only, empty at Suit-Up. `shared.rolls` keeps its job: a
roll is a draw, an event is a decision, and the provenance screen (07) reads both. The client supplies `at` through
`EndeavorService`, which already owns the clock — one new method, `timestamp(): string`, and the screens never touch
`Date`.

### Brief A — the package (one agent)

Everything testable without a browser, in `packages/endeavor`:

- `run/types.ts`: `OwnedAsset` gains `source` and a nullable `cardTier`; `EndeavorAgent` gains `deckAssets`;
  `EndeavorRun` gains `history`; `ShopSpace` gains the `sold` variant; `ENDEAVOR_RECORD_SCHEMA` 2 → 3. The header
  comment records why the mode version does not move.
- `run/suitUp.ts`: deals the 25 package Assets into `deckAssets`; leaves the pool untouched; seeds `history: []`.
- `rules/startingDeck.ts`: extract `signatureCardsOf`; `startingDeckFor` returns the package list it dealt, so
  Suit-Up cannot disagree with it.
- `rules/deck.ts` (new): `deckOf`, `equipAsset`, `unequipAsset`, `validateRunDeck`, the problem codes.
- `rules/problems.ts` (new): `EndeavorProblem { code, message }` and the two unions (buy, deck).
- `rules/shop.ts`: `buyOffer`; `shopViewOf` reports `sold`; nothing else moves.
- `rules/events.ts` (new): `withEvent(history, event)` mirroring `withRoll`, so the log has one append helper.
- `index.ts`: export the new surface.
- **Tests.** Suit-Up deals 25 package Assets and no pool copy; `deckOf` equals the stored deck for all sixteen
  hero × package combinations (40, and 41 for Valkyrie); buying succeeds and moves exactly one bucket copy, the XP and
  one event; each refusal writes an unchanged run; the other Agent's XP, Assets and deck are untouched; a fallen
  offer takes from its own tier; two spaces on one card make the second purchase `pool_exhausted`; equip/unequip
  round-trips an Asset, a package Asset included; the floor, the ceiling, the fourth copy, a locked Aspect and a card
  the Agent does not own are each refused with their code; the identity set cannot be touched; the three-Haymaker
  case ends with three owned and at most three in a deck; no purchase or move advances `shared.rng`.

### Brief B — the client (one agent, with the repository's Lit-expert brief)

- **Service.** `timestamp()` on `EndeavorService` (clock stays in one place). No other service change: `saveRun` is
  enough for both screens.
- **Hub.** `scenes/endeavor/hub/`: state gains `buyingTier`, `buyer: Record<ShopTier, AgentId | null>` and
  `confirmingBuy`; events gain `choose-buyer { tier, agent }`, `buy { tier }`, `keep-buy`, `confirm-buy`; a refused
  purchase shows its message and writes nothing; a successful one commits through `saveRun` and redraws. The page
  model adds a Buyer selector and a Buy row per offered space, a "Sold" label for `sold`, and a Decks action.
- **Deck screen.** New `scenes/endeavor/deck/{screen,page-model}.ts`, `views/endeavor/mc-endeavor-deck-page/**`
  (page, types, styles), route `panel("endeavor-deck", "/endeavor/deck", SCENES.endeavorDeck)`, page-map and
  `ENDEAVOR_ROUTES` entries, and a `view/endeavor-deck-model.ts`. Two Agent tabs; "In the deck" and "General
  Assets" sections; each row a card face (hover popover on desktop) with its quantity and one action — Equip on an
  Asset, Unequip on a card in the deck — plus the counted size and one legality line. An action that would be refused
  is disabled and says why (locked Aspect, deck at 50, fourth copy, floor reached).
- **Reuse, per the owner's instruction.** Copy from what exists rather than inventing: `mc-deck-row` / `mc-deck-grid`
  / `mc-deck-details` from `@mc/ui` for the rows; `view/campaign-deck-edit-model.ts` for the row/action/refusal
  wording pattern; `views/endeavor/mc-endeavor-hub-page/**` for the page shell, styles and the confirm-prompt and
  dialog wiring.
- **Standing screen rules.** Taps through `mc-button`/`onTap` only, never a bare `pointerup`; every control a
  `data-stop`; every card face opens the hover popover; consequences redraw from the saved run, never from a local
  guess; English text with keys under `endeavor.deck.*` and the new `endeavor.helicarrier.*`; screenshots at `se`,
  `pixel`, `tablet-portrait`, `tablet` and `desktop`.
- **Tests.** Hub page-model (buyer selector, sold space, disabled Buy with a reason); deck page-model (both sections,
  counted size, each refusal message, tab switch); page-element stop order for both; the lifecycle test in
  `packages/client/src/endeavor/endeavor-service.test.ts` extended: restock, buy, equip, save, reload through a
  second service over the same `IDBFactory`, and assert XP, both Asset lists, the deck and the history.

### Brief C — review (one agent, with the repository's code-reviewer brief)

Ranked blocker / should-fix / nit against this plan. Specifically check: `packages/engine` and `packages/content`
are untouched; no new RNG and no draw outside Restock; the purchase takes the offer's own bucket; a refused purchase
writes nothing; every write leaves `deck === deckOf(agent)`; the signature set is unreachable by any move; the
three-copy limit groups by title; `sold` is handled in every `switch` over the space state; the screens hold no run
state outside their scene modules; the fork-divergence list is exactly the upstream files touched.

### Documentation this ticket changes

- **`spec.md`** — one Implementation Decisions bullet: the starter package is dealt as owned Assets and never taken
  from the Asset Pool; story 22 ("a purchased Asset moves from the shared pool into that Agent's General Assets")
  stays true as written, and story 24 gains the equip/remove events.
- **`docs/endeavor-mode-design.md`** — §5.4's Agent shape gains `deckAssets` and the `source` on `OwnedAsset`; the
  run shape gains `history`; §5.6 states that package cards are Assets outside the pool and that every move leaves a
  legal deck; §5.8's Deck row describes the screen this ticket builds; §5.1 lists `rules/deck.ts`, `rules/events.ts`
  and `rules/problems.ts`.
- **`docs/endeavor-glossary.md`** — **done while planning (2026-12-08)**: `Asset` now names the starter package as a
  source; new **Package card**; `Shop space` gains `sold` and stops saying "buying empties it"; `Run log` splits into
  the **Roll** log and the new **Run event**.
- **`docs/adr/0002-…`** — one new ADR: an owned Asset carries its source, and the starter package is Assets outside
  the pool. Hard to reverse (every later economy rule reads ownership), surprising without context (the pool prints
  two Haymakers and an Agent may own three), and a real trade-off against quantity-only tracking.

### Verification

- `pnpm --filter @mc/endeavor test` and `typecheck`; the touched client tests; `oxlint` and `oxfmt --check` on
  everything touched. The full root suite only on an idle machine (the RAM limit recorded in ticket 01).
- By hand: open a run at 40 cards; restock until an offer the Agent can afford appears; buy it as Agent 1 and see the
  XP fall, the space read Sold and the Asset appear in General Assets; open Decks, equip it (41 cards), remove a
  package card back to 40, try to remove one more and be refused; reload and see the same deck, XP and history;
  seed a run where both spaces offer the same card and confirm the second purchase is refused rather than taking a
  copy that is not there.

### Explicitly not in this ticket

- Selling, R&D, trading, aspect unlocking, clearance, achievements, Mastery and SHIELD Tech (later milestones; the
  ownership model just has to survive them).
- Loot Drops and their selection flow (ticket 07's settlement).
- Launching an Encounter, the seat's grants and the engine's own deck validation (ticket 05).
- Any deck builder beyond owned Assets: no pool search, no hero change, no Aspect picking, no saving a named deck.
- Undoing a purchase; the history is append-only here, and the settlement undo is ticket 07's.
- Any change to `packages/engine` or `packages/content`, or any new random-number generator.
- The Playwright journey, which stays with the Encounter flow.

### Seams left for later tickets

- **Ticket 05 (launch).** The seat is the signature set plus the whole `deck`, and `validateRunDeck` has already
  guaranteed it legal, so the seat only needs the grant machinery ticket 02 described for off-Aspect cards.
- **Ticket 07 (settlement).** Looted and SHIELD Tech cards join `OwnedAsset` with their own `source`, and cards enter
  `generalAssets`; a sold card is the only path back to a bucket, and never for a package Asset. The settlement's
  Aftermath lines read `history` beside `shared.rolls`.
- **Ticket 08 (Recruit).** The identity set and the deck are both functions of `identityCardId`; recruiting a hero
  into a cell is the point where a later ticket decides whether an Agent's identity (and therefore its signature set
  and deck) changes. Nothing here assumes it cannot.

## Review fixes (2026-12-08)

The code review found one blocker and six should-fixes; all were taken except the reuse note below.

- **Blocker - the copy cap was a flat three.** A title is now capped by the engine's own reading (`min(3, printed Max N)`, one for a unique card), so a deck the run calls legal is legal to the engine's `validateDeck` at seat assembly (ticket 05). A bought pair of `Energy` (`Max 1 per deck`) is refused; a test pins it.
- **Title grouping is now proven.** Four copies across two ids of `Wakanda Forever!` are refused, which an id-keyed cap would pass.
- **The screen wiring is tested.** `hub/screen.test.ts` now covers a buy (one write, the space Sold, XP spent, the bucket down), a refused buy (no write, the package's message, the space still offered) and the Decks hand-off; a new `deck/screen.test.ts` covers an equip, the 39-card refusal, a conflict reload and Back.
- **One refusal, one source.** `purchaseCheck` answers both the Hub's dimmed Buy and `buyOffer`, so a dimmed button and a refused purchase cannot disagree. A missing catalogue bucket is a typed refusal, not a throw from a press handler.
- **The card pool is indexed once** (a `WeakMap`, as the engine's own deck index does) instead of once per row per paint.
- **Tests that could not fail were rewritten:** a snapshot for "writes nothing", identity assertions for "no draw", and the Buyer-selection test now gives one Agent XP so the disabled state actually flips.
- **Docs:** the §5.8 table row split back out, §5.9's "six `RouteDef`s" corrected, and one unused `endeavor.deck` key removed.

Not taken: reusing `mc-deck-row`/`mc-deck-grid` (they model a deck with a button, not one owned Asset with an action, so the rows follow the Hub's face-and-facts pattern); one shared Agent-label helper across two package modules (two words); the untracked `.codegraph/` index (not part of the fork's work).
