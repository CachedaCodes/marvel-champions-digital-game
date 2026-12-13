# Endeavor mode — design and build plan

**Status:** decisions recorded 2026-12-08. Nothing is built yet. This document is the record of the
decisions and the plan that follows from them; §10 lists what is still open.

**Mode:** _Marvel Champions: Endeavor_ (formerly _Conquest_) — a fan-made, community campaign mode.
It is **not** an FFG product. The Endeavor rulebook is the authority for the campaign layer; the Rules
Reference Guide (v1.8, `docs/rules/mc_rulesreference_v18_compressed.md`) remains the authority for every
game played underneath it. Where the two say different things about a game, the RRG wins.

**Related:** `docs/campaign-mode-design.md` (the eleven official box campaigns — a different, node-graph
campaign system), `docs/endeavor-glossary.md` (this mode's vocabulary), `docs/save-data.md`.

---

## 1. Context

The game implements every released product and all eleven official box campaigns. What it has never had is
a **meta-campaign**: progress that outlives a scenario and a deck, spanning dozens of games, with an economy.

Endeavor is exactly that, and it is the reason to build one: two **Agents** with independent XP and decks,
a shared **Asset Pool** and shop, a six-**Reality** map of **Drop Zones**, and hero recruitment across all
of it. Today that bookkeeping lives in a separate Nuxt companion app (`MC-endeavor-companion`), where a
human ticks minion defeats, counts side schemes and rolls dice by hand.

The digital game can do that bookkeeping itself: the engine already knows which seat defeated which minion,
which side schemes were completed, the difficulty and the outcome of every game. Bringing Endeavor into the
game deletes the manual step that is the entire reason the companion exists.

It is being built as a **fork** (see D13), so the overriding constraint is not "where does it belong in the
engine" but **how little of the upstream tree it has to touch**.

---

## 2. Sources

| What                                                | Where                                                                                                                                                                       |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Endeavor rulebook (v2.2)                            | `C:\Users\Cache\Documents\OBSIDIAN\Base Knowledge\sync-folder\Areas\Juegos\MC Endeavor\Endeavor Rulebook 2_2 (1).pdf` — 98 MB, image-heavy; the transcription target for §7 |
| Owner's transcribed notes                           | `…\MC Endeavor\MC Endeavor.md` (same folder) — the rulebook in text form, section by section                                                                                |
| Derived requirements                                | `MC-endeavor-companion/app_rough_reqs.md`                                                                                                                                   |
| Existing implementation (reference, not dependency) | `MC-endeavor-companion` — see D12                                                                                                                                           |
| Base-game authority                                 | RRG 1.8, `docs/rules/mc_rulesreference_v18_compressed.md`; `docs/project/rules-authority.md`                                                                                |

---

## 3. Ground truth this plan depends on

### 3.1 In the game (verified, with paths)

- **A campaign contract already exists and is generic.** `CampaignGameInput`
  (`packages/engine/src/campaign.ts:1473`) carries `campaignId`, `nodeId`, `definitionVersion`, `modes`, a
  flattened log (`shared` + per-seat `fields`), resolved `instructions`, `removedFromCampaign`, `seats`
  (identity + expanded deck + fields), `seed`, `setAsideCards`, `requiredModularSetIds`, `scenarioRuleSpecs`.
  `SessionConfig.campaign` (`packages/client/src/engine/host.ts:262`) passes one into any game.
- **Campaign-added cards are exempt from the 40–50 deck size — unless their grant says otherwise.**
  `CampaignGrant.deckSize` absent means exempt (`packages/engine/src/deck.ts`, "cards added to the deck as part
  of a campaign do not count toward a player's minimum or maximum deck size"); `deckSize: "counted"` makes the
  granted copy count after all (`GrantDeckSize`, `grantDeckSizesOf`), and every granted copy is exempt from the
  deck's single-aspect restriction either way.
- **The in-game footprint of Endeavor is cards, not new rules.** SHIELD Tech (SM 182–189), Mastery
  (GMW Market cards, 16150–16177), and every clearance-track reward (Command Team, Armored Vest, Life
  Model Decoy, Nick Fury…) are already scripted player cards in the pool. Endeavor hands them to decks and
  sets them aside; that is `grantCard` / `setAsideCards` vocabulary.
- **Outcomes are machine-readable.** `gameEnded` → `GameOutcome`; `characterDefeated` carries
  `sourceInstanceId`/`sourceRole`; `schemeDefeated` carries **no seat**; per-seat minion credit already
  exists in `packages/client/src/engine/record-feats.ts` and is persisted as `SaveMeta.summary.feats`.
- **Games are command logs** and replay to the same state and event stream
  (`packages/engine/src/engine.ts` `replay`), so a settled game is auditable rather than trusted.
- **`SaveMeta.campaignId` is stored** (`packages/client/src/engine/game-storage.ts:46`) and campaign games
  are correlated to their record by it (`packages/client/src/campaign/unfolded-game.ts:89`) — the same
  mechanism an Endeavor run can use to list its games.
- **Campaign screens are their own flows** under `packages/client/src/scenes/campaign/**` with pages under
  `packages/client/src/views/**`, registered in `router/routes.ts` + `router/install-router.ts`. There is
  no generic "a game just ended" hook that a foreign mode can subscribe to.

### 3.2 In the companion (a cross-check, and fixtures for rules it encodes)

- `app/data/assetPoolCatalog.ts` — **not a table to port.** The Asset Pool is the rulebook's printed page 14
  (330 entries, one bucket per card, 640 copies); ticket 03 (2026-12-08) diffed the companion's 322 entries
  against it and found 31 entries the page does not print, 90 printed cards missing, 79 quantity
  disagreements and 55 names repeated across buckets. Its **shape** — a MarvelCDB code, an Aspect, a Card Tier
  and a quantity — is the same one the game uses, which is why it reads as a table at a glance.
- `app/data/influenceDeckCatalog.ts` — 31 heroes with a Hero Tier (C 8 / B 8 / A 8 / S 7).
- `app/data/starterDeck.ts` — the two fixed aspect starter packages (15 aspect + 10 basic) and the Tier-C hero
  lists; the hero's 15 signature cards come from the game's own `STARTER_DECKS` content.
- `shared/types/loot.ts` — Reward Table (6×8), aspect map, reward→Card Tier map, XP compensation.
- `app/composables/useCampaign.ts` — shop restock/resolve, bucket-keyed pool, fallback chain.
- 172 passing tests documenting those rules (`app/composables/__test__/useCampaignShop.spec.ts` etc.).

### 3.3 Missing everywhere

- **The DZ → encounter map**: which villain(s) sit in DZ-1…10 of each of the six Realities. The companion
  never modelled it. It exists only in the rulebook and is transcribed in §7.
- Clearance, achievements, Mastery and Trade logic beyond placeholders (post-slice work, §6).

---

## 4. Decisions

Each decision is recorded with the reason it went that way, so it is not re-litigated later.

| #       | Decision                                                                                                                                                                                                                                           | Why                                                                                                                                                                                                                                                                                                                                                                 |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D1**  | Endeavor is a **first-class mode inside the game**: the run owns its state, every encounter is launched from the run, and rewards are settled from the engine's result — no manual ticking.                                                        | The engine already knows minion kills, side schemes, difficulty and outcome. Settling automatically is the only reason to bring the mode in rather than keep the companion.                                                                                                                                                                                         |
| **D2**  | **New `@mc/endeavor` package**, riding `CampaignGameInput` in and consuming a game result out, with **no edits inside `packages/engine` or `packages/content`**.                                                                                   | It is a fork: engine/content are the two packages most likely to change upstream, so divergence there is the most expensive kind. The contract is already generic enough to ride without changes (§3.1). Static tables live in the package.                                                                                                                         |
| **D3**  | Each **Agent owns a deck inside the run** (a copy), editable only through an Endeavor deck screen constrained to signature cards + their starter package + their General Assets.                                                                   | Cards are inventory in this mode, not a deck-building sandbox. A run must not change when the user edits a saved deck mid-campaign.                                                                                                                                                                                                                                 |
| **D4**  | A run always holds **two Agents**, and an encounter always **seats both in one local session**; solo means piloting both. Online co-op is out of scope.                                                                                            | Faithful to the mode, and it rides the game's existing multi-seat table and seat model. It keeps netcode off the critical path.                                                                                                                                                                                                                                     |
| **D5**  | First milestone is a **vertical slice**: Suit-Up → Helicarrier → Reality 01, DZ-1..3 → loot, shop and buy, recruit → one encounter launched and settled. Clearance, achievements, Mastery, Trade, R&D and the remaining five Realities come after. | Proves the whole spine end to end. The later systems add breadth, not new spine, and would delay the first real game.                                                                                                                                                                                                                                               |
| **D6**  | **All 60 DZ rows are transcribed now**, and a test asserts every referenced scenario exists in the pool.                                                                                                                                           | It is the one dataset nobody has, and a Drop Zone without its encounter list is not a Drop Zone. 60 rows is an afternoon, and it is better to find a missing scenario before anything is built on it.                                                                                                                                                               |
| **D7**  | **Every implemented hero is in the Influence Deck**, with a **curated hero→tier table** (the rulebook's 31 as written; the rest assigned and reviewed) and a coverage test.                                                                        | House rule: keeps the mode alive for later heroes. Written down as data so it is auditable and tunable, and a running campaign never silently changes tier when a pack lands.                                                                                                                                                                                       |
| **D8**  | The Asset Pool is the **rulebook's printed page 14**: **330 entries, one bucket per card, 640 copies**, as package data with a documented extension path. The companion's 322-entry table is a cross-check, not the source.                        | The starting quantities _are_ the economy (a Tier-S purchase is worth what its supply says). The page is what a player physically takes, and the companion's drift (31 invented entries, 90 missing cards, 79 wrong quantities) would have shipped a different economy. Extending the pool means inventing quantities, which is a balance change, not a data chore. |
| **D9**  | Settlement is **automatic**, shown on a **provenance screen** ("3 minions → L-2/L-1/L-1; 2 side schemes → 100 XP; DZ-2 cleared → 250 XP + L-2/L-2/L-1"), committed when the player leaves it, and undoable from the run history.                   | Automatic and inspectable beats automatic and opaque. Undo covers the mis-attributed case without turning settlement into a form.                                                                                                                                                                                                                                   |
| **D10** | The run owns a **seeded RNG**; every roll (restock, aspect, loot, R&D, influence draw) is recorded with purpose and result.                                                                                                                        | Makes the run reproducible and a bug report ("roll #37 was wrong") actionable, and keeps the shop honest. Manual dice entry is a later, optional addition.                                                                                                                                                                                                          |
| **D11** | **Both Agents receive the +50 XP** for a completed side scheme. _House rule — the mode gives it to the Agent who completed it._                                                                                                                    | The engine's `schemeDefeated` event names no seat and the per-seat credit lives in the client. Doubling one reward is a bounded, documented economy inflation; a prompt on every side scheme would reinstate the tedium the mode is meant to delete.                                                                                                                |
| **D12** | **`MC-endeavor-companion` is left exactly as it is** — half-finished, a mine of information, not a dependency.                                                                                                                                     | Nothing in the game reads it at build or run time. Its rule fixtures are reused deliberately; its Asset catalogue is not, because the printed page and the companion disagree (ticket 03). It is a reference, not a source of truth for anything the game does.                                                                                                     |
| **D13** | One long-lived **fork branch** with `upstream` pointing at `quincarter/marvel-champions-digital-game`; Endeavor lives in `packages/endeavor` plus the registration files listed in §5.9. **No feature flag.**                                      | In a fork the mode is the product. A flag adds a second code path through every launch and settle for nobody's benefit.                                                                                                                                                                                                                                             |

---

## 5. Architecture

### 5.1 Package layout

```
packages/endeavor/
  src/
    data/        assetPool.ts (rulebook p. 14, 330 entries), heroTiers.ts,
                 starterPackages.ts, realities.ts (6 × 10 DZ rows), rewardTable.ts
                 (the 6 × 8 D6 Analog Chart), shawarma.ts (the finite supply)
    run/         EndeavorRun, Agent, AssetPool, Shop, Roll, SettlementDraft and their storage contract
    rules/       pool.ts (one bucket per card), shop.ts (restock, the Agent's choice,
                 the tier chain, Buy), rolls.ts (the seeded draws and the log),
                 deck.ts (the run deck: ownership, moves, legality), events.ts (the
                 run's decision log), problems.ts (typed refusals), loot.ts (the
                 drop's fallback chain and compensation), settlement.ts (the draft,
                 the drop answers, the one commit, the Aftermath), XP, influence, recruit
    seam/        launch.ts (run → CampaignGameInput + seats), resultView (what the
                 client hands in); settlement.ts is the finished game → run seam
  GLOSSARY → ../docs/endeavor-glossary.md (linked, not duplicated)
```

`@mc/endeavor` depends on `@mc/engine` (types: `CampaignGameInput`, `CardId`, `GameState`, `GameEvent`,
`validateDeck`) and `@mc/content` (the card pool). Nobody depends on it except the client.

### 5.2 The seam out — launching a game

The run builds a `SessionConfig` whose `campaign` is a `CampaignGameInput` shaped like this:

| Field                 | Endeavor supplies                                                                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `campaignId`          | `"endeavor"` (the mode, not a box)                                                                                                                           |
| `nodeId`              | `"<run id>/<reality>/<dz>/<attempt>"`, e.g. `run-1/R-01/DZ-2/3`, so a save is attributed to one run                                                          |
| `definitionVersion`   | the mode's data version; a change marks open attempts incompatible                                                                                           |
| `modes`               | `{ campaign: { campaignId: "endeavor" } }` + the DZ's difficulty as `expert` / `heroic`                                                                      |
| `log`                 | the run's per-seat `fields` (xp, unlocked aspects) and the bits of shared state a card reads                                                                 |
| `instructions`        | campaign instructions for this slice: none (the SHIELD Tech grant rides on the seats, below)                                                                 |
| `removedFromCampaign` | cards sold out of this run's decks                                                                                                                           |
| `seats`               | both Agents: identity + expanded deck + per-seat fields, the off-Aspect copies granted, and the held Tech card granted (with its Enhanced face when flipped) |
| `seed`                | drawn from the run's seeded RNG, one per attempt, so the attempt replays                                                                                     |

The session then starts through the ordinary path (`store.start(config)`), and plays on the ordinary table.
Deck legality is satisfied without touching the engine. The seat's deck is the run's own 40–50 card deck, so
**every deck card whose Aspect is not the seat's chosen Aspect is declared as a `CampaignGrant` with
`deckSize: "counted"`** (ticket 02, 2026-12-08): the engine waives the single-aspect restriction for granted
copies while still counting them toward the range (§3.1). The pool's quantities are capped at 3 per card, so
copy limits hold on their own. A held SHIELD Tech card is granted with no `deckSize` rule — it is
permanent, so the RRG leaves it out of the count — and its Enhanced side arrives through `grantFaces`, which
setup applies as a turn-over at setup.

### 5.3 The seam in — settling a game

**Victory landed with ticket 06 (2026-12-09); the loss, the void, the in-play rewards and undo with ticket 07.** At game
end the client holds the final `GameState` and its `GameOutcome`. Game over presses Continue, finds the run by
`campaignId` + `nodeId`, and hands `rules/settlement.ts` only what the run and the finished game say:

```
settleEncounter(run, { nodeId, outcome, minionsDefeated, sideSchemesDefeated }, at)
  → { kind: "draft", run, draft } | { kind: "void", run } | refused
```

`minionsDefeated` is each Agent's credited defeats by card id, read from the client's own feat fold
(`SaveMeta.summary.feats.defeatedMinions`, summary version 8); `sideSchemesDefeated` is the table's count. A contract or
`teams` result is a **void**: one `settle` event with `outcome: "void"`, the attempt released, nothing paid.

The first call works out a **Settlement draft** and stores it on the run, awarding nothing: Loot Drops in a fixed order
(per Agent: the DZ row's three, the counted modular rows highest tier first, the credited minions in game order, then the
loss row), every Reward Table and Aspect Roll drawn from `shared.rng` and logged, the XP **lines** (DZ or loss row,
modular sum, side schemes, compensation) and, on a loss, one SHIELD Tech offer per Agent. Reopening the Aftermath draws
nothing. The Agent then resolves the drops in order (`nameDropAspect`, `takeDropCard`, and `openDrop` for a drained
chain's compensation), chooses a Tech card, and the Aftermath's exit calls `commitSettlement` exactly once: both Agents'
XP and Assets, the copies out of the pool, the Shawarma supply, the Tech decision and loss streak, one `settle` event and
the owed `debrief`, then `pendingSettlement` and `activeAttempt` are cleared. A second commit is a successful no-op.

`aftermathOf(run)` is the screen's read model: the Encounter, per-Agent XP before/after, one line per source (`dz`,
`modular`, `sideScheme`, `loss`, `minion`, `loot`, `shawarma`, `nothing`, `compensation`), the Tech offers, the
resolved/total count and the next drop; `cleared` is true only for a win. `undoLatestSettlement` reverses the latest
settlement exactly and appends an `undo` event; `settledEvents` is what 08 reads, so an undone settlement stops counting.
Nothing in the settle step reads the live campaign log or trusts the player.

### 5.4 Run state (shape, not schema)

`EndeavorRun` holds: `schemaVersion`, `modeVersion`, `poolVersion`, `seed`, `agents[2]`,
`shared { assetPool, shop, shawarma, rng, rolls, influenceDeck, candidates }` — built by tickets 03, 06 and 08 — and grows
with `achievements`, `realities` (the matrix), `history[]` (every purchase, deck move and launch, tickets 04–05, every
settlement, ticket 06, every undo, ticket 07, and every recruit and influence return, ticket 08), `activeAttempt` (the
launched Encounter the run is waiting on, ticket 05), `pendingSettlement` (its worked-out, unapplied draft, tickets
06–08), `debrief` (the shop reset the run owes before its next Encounter, ticket 07) and `status`.

`shared.assetPool` is `{ supplies }` keyed `(aspect, cardTier, cardId)`: **one bucket per card**, which is the
rulebook's unit and the only key under which a purchase takes exactly one card's copy. `shared.shop` is the three
spaces keyed by tier, each `unrestocked | unresolved | offered | empty`; `shared.shawarma` is the finite campaign supply
(ticket 06); `shared.rng` is the engine's `RngState` and `shared.rolls` is the append-only log (`n`, `purpose`, `value`,
`result`). `shared.influenceDeck` is the unrevealed hero decks, one list per Hero Tier in the table's order, and
`shared.candidates` is the Candidate Pool: heroes revealed but not recruited, each with who revealed it and the settle
event that earned the box (ticket 08).

`Agent` holds: `id`, `tier` position and `reality`, `identityCardId`, `deck: DeckContents`,
`deckAssets: OwnedAsset[]` (the owned Assets in it), `generalAssets: OwnedAsset[]`, `xp`,
`unlockedAspects[]`, `clearance: Record<Aspect, rank>`, `masteryUnits`, `masteryLoadout`, `shieldTech`
(`{ cardId, enhanced } | null`, campaign state rather than an Asset), `lossesInARow` and `heroDocument` (6 Realities × 4
Hero Tiers, each cell holding its recruit or null; the three checkboxes are derived from the win log, ticket 08).
The stored `deck` is the identity set plus `deckAssets` plus the held Tech card, rebuilt after every move, so a game
reads one `DeckContents` and never derives a deck at play time.

`OwnedAsset` records `(cardTier, cardId, source)`: the pool bucket identity plus where the copy came from
(`"pool"` or `"package"`), so a sold card returns to the right bucket and a package card never returns to any.
That is the one idea worth carrying over from the companion's ADR 0004, with the Aspect added: the rulebook assigns
the bucket, and a card can print in two Aspects.

### 5.5 Determinism

One RNG per run (`shared.rng`, the engine's mulberry32 `RngState`), advanced only by mode rolls, never by the UI.
Every draw appends `{ n, purpose, value, result }` to `shared.rolls`, and advances the state exactly once —
including a weighted draw over a single copy. A restock is therefore "rolls 41, 42, 43", inspectable and
reproducible. A launch draws the attempt's seed from the same stream (one `launch:seed:<node id>` roll), stores it on the
run's `activeAttempt` and in the game's own config, so both halves of the run replay independently. A reveal draws one
weighted position from the target tier's deck (`influence:reveal:<tier>`), removes the hero at draw time so the second
Agent's draw cannot pick it, and logs the position (ticket 08). A settlement's forced reveals are drawn after its drops,
so the draft's roll range covers them and reopening the Aftermath never draws again.

### 5.6 Decks and Assets

- A run's deck starts as identity (15 signature cards from `STARTER_DECKS`) + the aspect starter package
  (15 aspect + 10 basic from `data/starterPackages.ts`) = 40 — 41 for Valkyrie, whose identity set prints 16
  cards; the identity set is mandatory, so no package card is cut to force 40. It is then held to the base
  game's range (RRG v1.8 p. 49, settled by ticket 02): 40–50 counted cards, identity and permanents excluded,
  the identity set at its printed quantities, at most 3 copies of a title. An Asset in the deck counts toward that
  range, and one in the Agent's inventory does not; the identity set never leaves, and an Agent may remove owned starter
  cards down to the floor to make room (that removal allowance is the owner's reading, not a quoted sentence).
  **The package is dealt as owned Assets, never taken from the pool** (`source: "package"`, no bucket), so the pool keeps
  its printed quantities and an Agent may own a title the pool also holds. Every move refuses to leave the deck illegal,
  so a stored run is always a legal deck.
- Bought, looted and clearance cards enter **General Assets**; the deck screen moves them between General
  Assets and deck. A card enters the deck only if the Agent owns it and its Aspect is Basic, one the Agent has
  unlocked, or one the hero's own deckbuilding rule allows (Gamora, Adam Warlock and Spider-Woman keep their
  printed exceptions; the rulebook's F.A.Q. waives the unlock requirement, not their identity rule). Buying
  stays gated by the unlocked Aspect.
- Validation is split. At the run level the module is the authority — ownership, the unlock gate, the range,
  the identity set and the copy cap — because the engine's `validateDeck` enforces a single aspect and cannot
  judge a multi-Aspect deck. At seat level the assembled deck goes through `validateDeck` as a second opinion,
  with its off-aspect cards granted (§5.2).
- Selling returns the card to its pool bucket; the deck screen refuses to sell a card that is in the deck.
- At most one SHIELD Tech card per Agent: taken from the shared eight-card display after a loss, upgradable or
  swappable after a second consecutive loss, returned after a victory (§5.2, ticket 07). Being permanent, it
  never counts toward the range. It is campaign state (`shieldTech`), never an `OwnedAsset`: it lives in no pool
  bucket, is never sold, and `deckOf` is the one place it joins or leaves the deck.

### 5.7 Persistence

A new IndexedDB database `mc-endeavor` (registered in `packages/client/src/save-data/databases.ts`, whose
test fails if the list drifts), one `runs` store, records carrying `revision` + `writeId` and conditional
writes — the same shape as `CampaignRecord`, because the problem is the same one.

Record schema version and mode data version are both stored. A run whose either version no longer matches the
build's is **deleted, not migrated** (owner decision, 2026-12-08; spec story 12 is deferred because no released run
exists yet). The mode's client service is the one doorway that enforces it: `loadRun` deletes the stale row and
answers `null`, `listRuns` drops (and deletes) stale rows so the shelf never offers one, and `saveRun` is a
conditional write — a conflict is reported and reloaded, never overwritten.

### 5.8 UI surface

| Screen                            | Job                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Endeavor shelf (`/endeavor`)      | runs: resume, new, export/delete                                                                                                                                                                                                                                                                                                                                                                                                           |
| Suit-Up (`/endeavor/suit-up`)     | two Tier-C heroes, one Aggression + one Protection; creates the run                                                                                                                                                                                                                                                                                                                                                                        |
| Helicarrier (`/endeavor/hub`)     | XP per Agent, three shop spaces + restock, buy, the way to the map, the decks and the H.E.R.O. document; a pending Settlement draft replaces the shop and the map with **Show the Aftermath** (ticket 06); an owed debrief replaces the map with its Restock (or Restock/Keep after a loss), and the latest settlement offers **Undo** behind a confirmation (ticket 07); the document stays reachable while a debrief is owed (ticket 08) |
| Reality map (`/endeavor/map`)     | the full 6 × 10 Reality × DZ matrix and a launch dialog for a playable DZ: encounter, modular reward sets, difficulty, Launch (ticket 05); the route refuses while a draft or a debrief is pending                                                                                                                                                                                                                                         |
| HERO document (`/endeavor/hero`)  | both Agents' documents (switchable): the 6 × 4 matrix with each cell's three derived checkboxes, its recruit and its target tier; the campaign's next step; the shared Candidate Pool and a recruit dialog (ticket 08)                                                                                                                                                                                                                     |
| Deck (`/endeavor/deck`)           | one Agent at a time: a tab per Agent, the identity set and owned Assets in the deck, General Assets, a live counted size and one legality line; each row's single Equip/Unequip is dimmed with the package's own refusal                                                                                                                                                                                                                   |
| Aftermath (`/endeavor/aftermath`) | the Settlement draft from §5.3: the Encounter, both Agents' XP, one line per source (DZ/modular/side scheme/minion/loss/loot), the drops resolved in order, a victory's influence choice (reveal or Loot Drop), the loss's SHIELD Tech chooser, then the one exit that commits and returns to the hub (tickets 06–08)                                                                                                                      |

Views follow the existing pattern: `views/<screen>/mc-<screen>-page/**` + a `RouteDef`, with plain-TS
models in `view/` and colocated tests. The screens are Lit pages over the canvas, like the campaign ones.

### 5.9 The complete list of files touched outside the package

1. `packages/client/src/router/routes.ts` — the Endeavor `RouteDef`s (shelf, Suit-Up, run home, deck, Reality map;
   the HERO and Aftermath screens join them as they land).
2. `packages/client/src/router/install-router.ts` — the page map entries.
3. `packages/client/src/save-data/databases.ts` — `mc-endeavor`.
4. `packages/client/src/scenes/keys.ts` — scene keys for the Endeavor screens.
5. The shared game-over path — one branch: a save whose `campaignId` is `"endeavor"` looks its run up by the
   launched attempt's node id, reads the finished game's own facts (credited minions, defeated side schemes), works out
   and saves its Settlement draft on a win or a loss, opens the Aftermath, and reports a void on a concession
   (tickets 05–07). **This is the only edit inside an existing flow, and the only one a reviewer should look at
   closely.** It also widens the client's feat fold (`engine/record-feats.ts` + `game-summary.ts`, summary version 7 → 8)
   with the card ids of each seat's defeated minions: that is the mode's one declared divergence inside upstream client
   code, and it is additive. `docs/endeavor-mode-design.md` records it here.
6. `packages/client/src/endeavor/endeavor-service.ts` and `idb-endeavor-storage.ts` — the mode's one doorway to
   its runs (create, load, conditional save, delete) and its IndexedDB store (`mc-endeavor`/`runs`).
7. `packages/client/src/i18n/en.ts` — the `endeavor.*` keys, English only (owner decision, 2026-12-08).
8. `packages/client/src/view/endeavor-*.ts` and `packages/client/src/scenes/endeavor/**` — the screens' plain-TS
   models and their scene modules, which hold no run state of their own (including `endeavor-map-model.ts` and
   `scenes/endeavor/map/**`, ticket 05).
9. The title screen's one new door and the scene table behind it: `packages/client/src/scenes/{scene-order,
   scene-table,title-actions}.ts`, `packages/client/src/view/title-page-model.ts`, and the Endeavor branch they
   reach (ticket 01).
10. `packages/ui/src/shared/button.types.ts` and `components/mc-button/**` — the blue `accent` button kind, the
    mode's accent. **This is the one change inside a shared package, and the most likely place to conflict with
    upstream:** it is additive (a new kind, no existing kind changed).
11. `packages/client/src/save-data/save-file.ts` (+ its tests) — an Endeavor run named in the save summary, and
    `packages/client/package.json` / `pnpm-lock.yaml` for the workspace dependency.
12. `packages/cards/src/endeavor/life-model-decoy.ts` (+ its test) and its export from `packages/cards/src/index.ts`
    — the Life Model Decoy's synthetic campaign card and abilities, scripted there because abilities live in
    `@mc/cards`, but **not** merged into `PLAYABLE_ABILITIES`: the client attaches them only through a synthesized
    pack on Endeavor launch sessions whose seat carries the card (tickets 25–26), so ordinary games never see them.

Everything else — rules, data, decks, settlement, screens, storage — lives in `packages/endeavor` and
`packages/client/src/views/endeavor/**`.

---

## 6. Milestones

Each milestone is independently verifiable; none of them requires an engine change.

**M0 — Data (no UI).**
Transcribe the printed Asset Pool (330 entries, one bucket per card), the hero→tier table, the two starter
packages, the Reward Table, the 60 DZ rows and the reward rows. _Accept_: every one of the 330 entries resolves
to a playable player card at the Aspect the page prints, and each of the sixteen printed buckets closes on its
page-14 header (with the four overcounting headers recorded); every referenced scenario exists; each of the 60
rows has XP + three Loot Tiers and a difficulty.

**M1 — Rules core (no UI).**
Run creation, seeded RNG + roll log, loot (Reward Table → aspect roll → card draw → downward fallback → XP
compensation → Shawarma exhaustion), shop (restock, resolve an "agent's choice" space, buy with XP gated by
unlocked Aspect) and pool buckets. _Accept_: **done for the shop by ticket 03** — the printed checksums are
asserted, a fixed seed reproduces its shop and its roll log, a 6 waits for the Agent, the tier chain falls
S→A→B→C with no XP for an empty space, and a restock reserves nothing. Buying landed with ticket 04; loot, the downward
chain, XP Compensation and the finite Shawarma supply with ticket 06. The companion's shop/loot test cases remain
fixtures where they assert a rule; a purchase or a winning pick moves exactly one card from bucket to General Assets and
decrements the bucket.

**M2 — Suit-Up.**
Two different Tier-C heroes, one Aggression and one Protection, each into its 40-card starting deck (41 for
Valkyrie, whose identity set prints 16). _Accept_: no run exists before both choices resolve; the created decks
validate; the chosen heroes are registered and removed from the Influence Deck.

**M3 — Helicarrier.**
Three spaces, restock with confirmation, an "agent's choice" space resolved by a dialog, buy, per-Agent XP
and the run log. _Accept_: state survives a reload byte-identically; an unaffordable or locked-Aspect buy is
refused; the restock does not reserve cards (the bucket decrements on purchase).

**M4 — Launch and settle.**
The DZ picker (Reality 01, DZ-1..3 + modular sets), the `CampaignGameInput` builder, and the Aftermath screen.
_Accept_: a played game yields exactly the DZ row + minion drops + side-scheme XP + a loss compensation when
lost; every settlement line names its source; leaving the screen commits; the run's history shows the game
and its seed; replaying the saved game reproduces the same settlement.
**Landed by ticket 05 (2026-12-09):** all 60 Reality × DZ rows (printed p. 6 and pp. 9A–9B), the Reality map, the
launch dialog and the `CampaignGameInput` builder; a launched attempt is stored on the run and found by node id from
Game over.
**Landed by ticket 06 (2026-12-09):** the Reward Table and the Loot Drop chain, the Settlement draft and its one
commit, and the Aftermath screen the victory returns to.
**Landed by ticket 07 (2026-12-09):** the loss row and the SHIELD Tech lifecycle, minion and modular drops, the
side-scheme house rule, the void outcome, the debrief gate and undo. A loss pays the loss row, the in-play rewards and a
Tech card; a concession is a void.
**Landed by ticket 15 (2026-12-12):** Reality 01 is playable whole (DZ-1..10), and Reality 02 opens once both Agents have
recruited a hero there, which follows finishing Reality 01. A row is `implemented` by the build; whether a run may play it
is `realityOpenFor`. Realities 03–06 stay in the data as unimplemented.
**Landed by ticket 16 (2026-12-12):** the build now covers every Standard, Standard II, Expert and Expert II row: Reality
03 whole and Reality 04 DZ-1..5. The rows are a per-DZ table (`IMPLEMENTED_DZS`), because Reality 04's other five rows are
Heroic I; a H.E.R.O. tier counts as playable only when all three of its printed slots can be filled by an implemented row,
so the campaign's next step stops at Reality 04 Tier B instead of asking for a Heroic cell. That last win still marks its
box but earns no award, because the reveal would target Reality 04's Heroic Tier A.

**M5 — Recruit.**
Influence slots marked on DZ completion, seeded influence draw, candidate pool, recruit at tier completion,
hero lock to the Reality, matrix UI. _Accept_: a Tier-C completion offers a Tier-B draw; a candidate is
consumed on recruit and the rest return to the deck; a locked hero cannot be seated outside its Reality.
**Landed by ticket 08 (2026-12-09):** every hero deck is tiered (the rulebook's 31 unchanged, 40 curated
extensions), a win marks the DZ's own box then the shared middle box, both Agents mark it, the reveal is drawn
from the run's stream after the drops and appears in the Aftermath with its Loot alternative, the recruit writes
the next cell of the same Reality, the unchosen return once both Agents have recruited, and the H.E.R.O. page
shows both documents and the Candidate Pool. Seating a recruited hero's deck and the Influence Deck Reset stay
out of this slice.

**After the slice**, in this order: sell; R&D; learn an Aspect; opening the rest of the campaign; clearance tracks (with
Life Model Decoy); achievements; Mastery units and loadout; Trade. (Selling, learning and every non-Heroic row of the
campaign have landed; clearance and the rest are still ahead. Heroic mode is out of scope.)

---

## 7. Content work

1. **DZ rows (60).** For each Reality and DZ: the encounter list (villain + scenario ids), difficulty,
   the modular sets a player may add, XP, and three Loot Tiers. Transcribed from the rulebook; the reward
   rows already exist in `app_rough_reqs.md` and are cross-checked against it.
2. **The map is not the reward row.** DZ-6/1 … DZ-10/5 are equivalence notations across adjacent Realities,
   not hybrid Drop Zones; DZ-4/5 and DZ-9/10 are flexible influence requirements. Model both as predicates
   over "which DZ was completed", never as extra DZ ids.
3. **Hero tiers.** Rulebook 31 as written, then each remaining hero assigned and reviewed, with the reason
   recorded. A test fails when a playable hero has no tier. Since ticket 08 the table has one entry per hero deck
   (71): the rulebook's 31 `source: "rulebook"`, the owner's 40 `source: "extension"` with its list grade in `note`,
   and the six unlisted heroes defaulted to Tier B pending review.
4. **Starter packages.** Names → codes, resolved through the pool; a test fails when a name does not resolve.
5. **Scenario existence.** Every DZ-referenced scenario must be in `POOL_SCENARIOS`; a missing one is a data
   bug, not a runtime surprise.

---

## 8. Verification

- **Ported fixtures:** the companion's 172 tests are not runnable here (Vue/Nuxt), but the cases that encode
  rules — restock, fallback chain, XP compensation, aspect resolution, sale values — are rewritten as
  `@mc/endeavor` tests with the same expectations.
- **Determinism:** same seed → same roll log → same settlement; a run's history replays.
- **Golden run:** one scripted run (Suit-Up → two restocks → buy → win DZ-1 → recruit) asserted end to end,
  the way `packages/cards/src/campaigns/trors.test.ts` asserts a campaign.
- **Data validators:** the four tests in §7 (codes, scenarios, tiers, names).

---

## 9. House rules and their consequences

These deviate from the rulebook deliberately and are labelled as house rules everywhere they appear.

1. **All heroes are in the Influence Deck (D7).** A 69-hero deck makes recruiting strictly easier than the
   mode intends: more candidates, better tiers available, and "Influence Deck Reset" rarely triggered.
2. **Both Agents get the side-scheme XP (D11).** The pair earns 100 XP per side scheme rather than 50.
3. **The Asset Pool is frozen at the printed 330 cards (D8).** A hero released after 2022 can be recruited but cannot
   grow from the pool, so late heroes are weaker in a run than the rulebook's 31.

---

## 10. Open questions

Each of these is settled by the transcription in §7 or needs a decision when it is reached; none blocks M0–M3.
Deck size, Aspect gating and SHIELD Tech were settled by ticket 02 (2026-12-08) and live in the spec's
"Rules settled by ticket 02" section; §5.2 and §5.6 follow them.

1. **Heroic variants — resolved 2026-12-12 (owner).** Heroic mode is **not implemented**: neither the mode's own
   variant (only the first player takes the extra cards; Heroic II/III escalate differently) nor the engine's official
   Heroic as a stand-in. A Reality therefore opens only its Standard, Standard II, Expert and Expert II rows; rows printed
   Heroic I–III (Reality 04 DZ-6..10, all of Reality 05 and Reality 06) stay unplayable. Reopen only if Heroic is wanted
   later.
2. **Mastery loadout — resolved 2026-12-13 (owner; ticket 22).** Mastery Units are capacity, not currency, earned one
   per completed Reality and per Decoration and at Clearance ranks 09/10. Mastery Cards are the GMW Market cards
   (Milano-specific excluded) with a `unitCost` — that printed cost is the cost the mode means (rulebook p. 8). Possession
   is free from the shared deck; equipping is capped by Units, swapped between Encounters, and equipped cards count in the
   launched deck.
3. **Trading between two Agents on one device — resolved 2026-12-13 (owner; ticket 23).** The rulebook prints free trade
   of assets and XP, uneven allowed (p. 10), and its Helicarrier display adds an undefined "Swap Aspects". Implemented as:
   one confirmed movement at a time at the Helicarrier, Inventory Assets and XP only (decked Assets move after unequip),
   and Swap Aspects exchanges learned Aspects only — never the starting Aspect — refused in advance if either current
   deck would become illegal. No netcode (D4).

---

## 11. Out of scope

- Online co-op / split seats across devices (D4).
- Extending the Asset Pool beyond the printed 330 cards (D8).
- Migrating or retiring `MC-endeavor-companion` (D12); it stays as-is.
- Refactoring the official box-campaign system to share code with Endeavor. They are different systems that
  share primitives, and touching the box campaigns is upstream divergence with no payoff.
- Any change to `packages/engine` or `packages/content` (D2). If one turns out to be unavoidable, it is a
  decision to reopen, not a detail to absorb.
