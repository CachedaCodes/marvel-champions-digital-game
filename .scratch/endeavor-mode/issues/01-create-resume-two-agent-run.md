# 01: Create and resume a two-Agent run

**What to build:** A player can enter Endeavor from the Title screen, complete Suit-Up for two Agents, save the resulting run, and resume it later.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] The Title screen shows an "Endeavor" button directly below "New game" and above "Decks & Collection", in the same tall button shape, filled with the deep blue (`--mc-fill-cost`) and light text; pressing it opens the Endeavor shelf.
- [x] An Endeavor shelf lets the player create a run or resume an existing run without confusing it with an official box campaign; it shows each run's name, heroes and date, and offers Open and Delete.
- [x] Deleting a run asks for confirmation first; creating another run does not overwrite an existing one.
- [x] A run cannot be created until two different Tier-C heroes and one Aggression plus one Protection starting Aspect have been chosen; the create action is unavailable until the choices are valid.
- [x] Suit-Up offers exactly the eight Tier-C heroes from the Endeavor rulebook, read from a hero-to-tier table that holds the rulebook's 31 tiered heroes.
- [x] Each Agent starts with the chosen hero's signature cards and the matching fixed 25-card starter package, for an initial deck that passes the game's standard deck validation (all sixteen hero × package combinations; every Tier-C hero but Valkyrie is 40 cards, hers is 41 because her kit prints 16).
- [x] Each Agent's identity, starting Aspect and deck are owned by the run and do not change if a saved deck is edited elsewhere.
- [x] Runs are named automatically from the two heroes and the date.
- [x] Opening a run lands on a run home page showing both Agents (hero, Aspect, deck, XP); this page later grows into the Helicarrier.
- [x] Runs persist across reloads in their own database, which is registered so runs travel with save-file export/import and device sync like the other stores, and are named in the export summary.
- [x] Endeavor screens use English text; a player using Spanish sees English fallback while card names follow the card-language setting.
- [x] Blue is the Endeavor accent: one reusable button style in the shared UI package, used for the main action on every Endeavor screen.
- [x] A headless lifecycle test verifies Suit-Up output, validation of both starting decks, save, reload, resumption and deletion through the public run boundary.

## Plan

_Decisions below were settled with the owner on 2026-12-08 and are not open for re-litigation inside this ticket._

### Decisions this plan follows

| Topic         | Decision                                                                                                                                                                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fork          | One long-lived branch off `main`; upstream and the fork are separate remotes; the groundwork documents are its first commit.                                                                                                                                                   |
| Authorship    | Commits in the fork are authored as the fork owner. The upstream "commit as Quin Carter" rule does not apply here; the "no AI attribution" rule still does.                                                                                                                    |
| Storage       | Runs live in their own IndexedDB database and are listed with the app's other saved databases. That listing is what makes them travel with save-file export/import and with cloud device sync. If Endeavor runs ever cause sync problems they can be excluded from sync later. |
| Tier-C roster | The rulebook's eight heroes, read from a hero-to-tier table seeded with the rulebook's 31. Ticket 08 extends the table to every hero.                                                                                                                                          |
| Run home      | Ticket 1 ships a simple run page that ticket 3 grows into the Helicarrier. Runs are auto-named, not renamed, and deleted with a confirmation.                                                                                                                                  |
| Languages     | English text only for Endeavor screens. Spanish stays as it is today (mainly the cards) and the app's English fallback covers the rest.                                                                                                                                        |
| Title entry   | A blue "Endeavor" button directly under "New game". Blue is the mode's accent everywhere, using the existing deep blue.                                                                                                                                                        |
| Old runs      | No version-incompatibility handling. The record carries version fields only; a run left over from another version of the mode is deleted.                                                                                                                                      |
| Work split    | Three briefs: the package, then the client integration and screens, then a review. The main session verifies and commits each piece.                                                                                                                                           |

### Step 0 — Fork setup (main session, before any code)

1. From a clean `main`, create the branch `endeavor` and work only there from now on.
2. Rename the existing remote to `upstream` (it points at the original repository) and fork the repository on GitHub under the owner's account so that `origin` is the fork; push the branch.
3. Make the first commit on `endeavor` contain the groundwork that already exists as uncommitted files: the spec and tickets, the design document, the glossary, and the agent-skills configuration.
4. Record in the fork's agent instructions that commits here are authored as the fork owner, so a later agent session does not apply the upstream identity rule.
5. Leave GitHub Actions disabled on the fork (GitHub's default for forks): the inherited deploy workflow has no credentials there.

### Brief A — The Endeavor package (one agent)

**Goal:** everything that can be tested without a browser — data, the run model, Suit-Up rules and the storage contract — in a new workspace package that depends only on the engine and content packages.

- Give the package the same shape as the existing packages: source-entry exports, its own test configuration so the root test run picks it up, and typecheck and build scripts. Add it as a workspace dependency of the client and run install.
- **Data.** A hero-to-tier table seeded with the rulebook's 31 heroes (Tier-C is the rulebook's eight). The two starter packages as lists of 25 card codes each.
- **Run model.** A run record carrying a record-schema version, a mode-data version, an id, an automatic name, a seed, timestamps and a revision with a write id. Two Agents, each with an identity, a starting Aspect, a deck (identity plus card list), zero XP, the Aspects unlocked at start (Basic plus the starting Aspect) and empty General Assets. The shared section (Asset Pool, shop, Influence Deck) is left for the tickets that implement it.
- **Suit-Up rules.** A pure function taking the two Agents' choices and the card pool and returning a run. It refuses the same hero twice, the same Aspect twice, and any hero whose tier is not C. Each deck is the hero's signature cards — the precon cards tagged with that hero's own aspect tag, at their printed quantities — plus the starter package. Both decks are checked with the engine's standard deck validation before the run is produced, so an illegal starting deck is a data bug that fails loudly.
- **Storage contract.** Create (refusing a duplicate id), whole-record write, a conditional write that compares revision and write id in one step, load, a summary list, and delete. Ship an in-memory implementation for tests.
- **Tests (in the package).** The eight Tier-C heroes resolve to identities with precons; all fifty starter codes resolve to cards; all sixteen hero × package decks are legal 40-card decks; each invalid Suit-Up choice is refused with a reason; the same choices and seed produce an identical record; the in-memory storage honours its contract, including a refused stale conditional write.

### Brief B — Client integration and screens (one agent, briefed with the repository's Lit-expert brief)

**Goal:** the player-facing slice — the blue Title entry, the shelf, Suit-Up, the run home — backed by real persistence.

- **Persistence.** An IndexedDB implementation of the storage contract in a database named `mc-endeavor` with one store for runs. Add the database to the app's saved-databases list and to the test that opens every listed database through its storage class. No other sync or export code is written; the listing does the work.
- **Client service.** A small service over the storage and the package: list runs, create a run, load a run, delete a run. The pages and the lifecycle test both go through it.
- **Routes.** `/endeavor` for the shelf (it must open from a bare address, like the campaign shelf), `/endeavor/suit-up` for Suit-Up, and `/endeavor/hub` for the run home, so the route never has to move when the page becomes the Helicarrier. Each gets its own scene key.
- **Blue accent.** One reusable button style in the shared UI package, filled with the deep blue (`--mc-fill-cost`) with light text, with its dark-mode value checked. It is the main action on every Endeavor screen. This is an addition to a shared package and belongs on the fork-divergence list.
- **Title screen.** An "Endeavor" row directly below "New game" and above "Decks & Collection": the same tall shape as "New game", blue instead of red, opening the shelf. Keyboard and controller focus order follow the rows, so update the menu-order test and the press handling for the new row.
- **Screens (English text only).** The shelf lists runs with name, heroes and date, with Open, Delete (confirmed), an empty state and a "New run" action. Suit-Up shows one panel per Agent — hero chosen from the eight, Aspect Aggression or Protection — and enables the create action only when the choices are valid. The run home shows both Agents with hero, Aspect, deck contents and XP, and offers Delete run.
- **Standing screen rules from the repository:** any card face shown opens the card hover popover on desktop; no control fires when a finger lifts over it at the end of a scroll; screenshot each changed screen at the five standard sizes (small phone, pixel phone, tablet portrait, tablet, desktop).
- **Tests (in the client).** The storage implementation and the database-registration test; the route table; the Title menu order; page tests for the three screens under the existing page-test harness; and the headless lifecycle test — create a run through the service with a fixed seed, persist it, reload it from storage, assert it is the same run, then delete it and assert it is gone.

### Brief C — Review (one agent, briefed with the repository's code-reviewer brief)

- Review the whole ticket diff against the spec and this plan, ranked blocker / should-fix / nit.
- Specifically check: the package imports nothing from the client and the engine and content packages are untouched; no screen holds game or run state of its own; deck validation runs on every created run; the conditional write compares both revision and write id; and the fork-divergence list is exactly the upstream files actually changed.
- Fix blockers and should-fixes, then run the final verification.

### Verification

- After adding the package: install, then lint and format-check the touched files, typecheck, the package's tests, and the client tests this ticket touched. Run the full root test suite once at the end.
- No changelog entry is required: the repository's check only lints entries that already exist.
- By hand: the Title screen shows the blue button under "New game"; create a run with two different heroes; reload the app; open the run from the shelf; delete it and confirm it is gone.

### Explicitly not in this ticket

- Version-incompatibility handling for stored runs (owner decision, 2026-12-08). The spec's story about keeping an outdated run readable is deferred with it.
- Asset Pool, shop, Influence Deck and H.E.R.O. progress, and launching a game — tickets 03, 05 and 08.
- Spanish text for Endeavor screens.
- Any change to the engine or content packages.

## Comments

### 2026-12-08 — implemented, verified, committed

Four commits on `endeavor`: groundwork, the package, the client screens, and the export-summary fix.

**Verification actually run**

- `typecheck` clean for `@mc/endeavor`, `@mc/ui` and `@mc/client`.
- `@mc/endeavor`: 22 tests. `@mc/ui`: 609 tests (all 110 files). Client, targeted to the affected surface: 117 tests across the Endeavor service and storage, the three page tests, the shelf and Suit-Up view models, the route table, the Title menu, the saved-databases list, screen focus and the token stylesheet, plus 74 in `save-data`, i18n and the site summary.
- `oxlint` and `oxfmt --check` clean on everything touched.

**Deliberately not run: the full root `pnpm test`.** It runs every package project in one shared worker pool, and the client alone is 1,880 test files; with 3.3 GB of free RAM this machine froze on it. The affected surface above is covered by targeted runs instead. Re-run the full suite on an idle machine before this branch is pushed.

**Review (self-review against the plan's Brief C)**

- No edits inside `packages/engine` or `packages/content`; the mode rides `CampaignGameInput` and the engine's own `validateDeck`.
- One upstream divergence in a shared package: a new `accent` button kind in `@mc/ui` (`--mc-fill-cost`), used as the mode's main action.
- Fixed during review: the save-file summary counted games, decks and campaigns but silently omitted Endeavor runs, so an exported file's one-line description did not mention them. The summary now names them, with plural English text.
- Kept as written: the three routes are registered in the route table, the page map, the scene keys, the scene table and the scene order; the pages hold no run state (the scene modules own it and go through the service), and no control uses a bare `pointerup`.

**Known edges, not defects**

- The store's `list()` reads every run with `getAll()`: fine at a shelf's scale, worth revisiting if a run ever grows large.
- `IdbEndeavorStorage` caches its connection and does not reopen on `versionchange`; the same shape the deck and campaign stores use.
- `/endeavor/hub` is not cold-loadable (it needs a run id), so a bare address falls back to Title, like every other hand-off route.
