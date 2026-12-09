# Endeavor campaign mode — first playable vertical slice

Status: ready-for-agent

## Problem Statement

Players who want to run the fan-made _Marvel Champions: Endeavor_ campaign currently have to track a second, long-lived campaign outside the digital game. The existing Endeavor companion can record setup, Assets, Loot and progression, but encounters are played separately and the player must manually count minion defeats, side schemes, XP, rewards and dice rolls. This splits a campaign across tools and makes errors and lost state likely.

The digital game already runs and records Marvel Champions encounters, including their outcome and per-seat minion defeats. It does not yet provide Endeavor's persistent two-Agent campaign, its economy and progression, or a connection between an Encounter and Endeavor settlement.

## Solution

Introduce Endeavor as a first-class campaign mode in this fork. A player creates a persistent run for two Agents, prepares each Agent's deck, uses the Helicarrier and Asset Pool, chooses an available Drop Zone (DZ), and plays both Agents in one local game session. The finished Encounter is settled automatically from the game's result. A provenance view explains the XP, Loot and progression awarded, and the run can be resumed later with its history intact.

The first playable slice covers Suit-Up, the Helicarrier's restock and purchase loop, Loot, Reality 01 DZ-1 through DZ-3, automatic victory/loss settlement, and the Tier-C-to-Tier-B Recruit step. The content package contains all 60 Reality × DZ records from the Endeavor rulebook, but later Realities are not playable in this slice.

## User Stories

### Create and resume an Endeavor run

1. As a solo player, I want one Endeavor run to contain exactly two Agents, so that I can pilot both sides of the campaign at one table.
2. As a player creating a run, I want to choose two different Tier-C heroes, so that the run starts with legal, distinct identities.
3. As a player creating a run, I want one Agent to start with Aggression and the other with Protection, so that the initial Aspects follow Suit-Up rules.
4. As a player creating a run, I want both starting choices to be required before the run is created, so that I cannot leave a half-configured campaign as an active run.
5. As a player, I want each Agent's initial deck to combine that hero's signature cards with the chosen Endeavor starter package, so that both start with the intended 40-card deck (41 for a hero whose identity set prints 16 cards, as Valkyrie's does).
6. As a player, I want to edit each Agent's deck using only their signature cards, starter cards and owned Assets, within the game's 40–50 card range and only with Basic cards, Aspects that Agent has unlocked, or cards their hero's own deckbuilding rule allows, so that the deck cannot contain cards the Agent does not own or cannot play.
7. As a player, I want the two Agents' decks to be stored as part of the Endeavor run, so that editing a saved deck elsewhere cannot silently change a campaign in progress.
8. As a player, I want to see separate XP, unlocked Aspects, General Assets and progression for each Agent, so that I can make decisions for the correct Agent.
9. As a player, I want the Asset Pool, shop, Influence Deck and Candidate Pool shared by the two Agents, so that campaign resources are not accidentally duplicated per Agent.
10. As a player, I want to resume a run after leaving or reloading the game, so that the full campaign can be played across multiple sessions.
11. As a player, I want multiple Endeavor runs to remain separate, so that starting another campaign does not overwrite the one I already have.
12. As a player, I want a run whose stored mode data version is no longer compatible to remain readable and identified as incompatible, so that an update never silently changes its rules or progress. _(Deferred by the owner, 2026-12-08 — see Further Notes.)_

### Asset Pool and Helicarrier

13. As a player, I want the shared Asset Pool to start with the rulebook's printed catalogue on page 14 — 330 entries, one bucket per card, 640 copies, the four buckets whose printed headers overcount their own lines recorded rather than hidden — so that the campaign economy is exactly the supply the mode prints.
14. As a player, I want each pool quantity to be tracked by Aspect, Card Tier and card identity together, so that copies of the same card in different Aspects or tiers remain distinct supplies.
15. As a player, I want to see the three Helicarrier shop spaces (Tier B, Tier A and Tier S) and their costs, so that I know what can be bought and by whom.
16. As a player, I want the shop's current offers to be saved in the run and not regenerated when I open the Helicarrier, so that merely viewing the screen does not change the campaign.
17. As a player, I want Restock to roll an Aspect for each shop space and choose a card from the matching pool bucket, so that the shop follows Endeavor's D6 rule.
18. As a player, I want a roll of 6 to leave the offer's Aspect unresolved until I choose one, so that the Agent's Choice result is explicit rather than guessed.
19. As a player, I want to confirm before restocking, so that an accidental click does not replace existing offers.
20. As a player, I want buying an offer to charge the selected Agent 250 XP for Tier B, 500 XP for Tier A or 1,000 XP for Tier S, so that shop purchases use the correct price.
21. As a player, I want a purchase to be refused when the Agent lacks XP or has not unlocked the offer's Aspect, so that purchase eligibility is enforced by the mode.
22. As a player, I want a purchased Asset to move from the shared pool into that Agent's General Assets, so that ownership and future deck building stay consistent.
23. As a player, I want an offer not to reserve a pool copy until it is bought, so that Restock itself does not consume shared supply.
24. As a player, I want every Restock roll and purchase recorded in the run history, so that I can inspect how the current shop and inventory came about.

### Loot and Encounter selection

25. As a player, I want a Loot Drop to use its Loot Tier and a D6 against Endeavor's Reward Table, so that its reward type is resolved consistently.
26. As a player, I want a Tier B, A or S reward to resolve an Aspect Roll and then let me select an eligible card from the matching pool, so that the reward is both random and actionable.
27. As a player, I want an empty reward bucket to fall back to eligible lower Card Tiers before receiving XP Compensation, so that available lower-tier Assets are not skipped.
28. As a player, I want an empty Tier-C Basic reward to compensate 50 XP and other exhausted card rewards to compensate 100 XP, so that pool exhaustion follows Endeavor's rule.
29. As a player, I want the finite Shawarma supply tracked across the run, so that an exhausted Shawarma result uses the specified compensation instead of creating an extra card.
30. As a player, I want to choose from the current Reality's available DZs, so that the next Encounter is tied to H.E.R.O. progression rather than an unrelated scenario picker.
31. As a player, I want the DZ record to provide its encounter choices, difficulty and reward row, so that launching an Encounter does not require re-entering those rules.
32. As a player, I want to add eligible modular encounter sets to a DZ Encounter, so that I can use Endeavor's additional challenge and reward rules.
33. As a player, I want the modular-set reward tier to be determined from the sets selected for that game, counting only the two highest-tier sets where the rulebook says to, so that extra difficulty is settled correctly.
34. As a player, I want both Agent decks to be seated in one standard local game session, so that the campaign can be played without online co-op or a separate rules engine.
35. As a player, I want the Encounter's campaign context, selected DZ, difficulty, decks and seed saved with the game, so that its result can be replayed and attributed to the correct run.

### Automatic settlement and run history

36. As a player, I want a victory to award each Agent the DZ's XP and three Loot Drops, so that the main mission reward is applied without manual entry.
37. As a player, I want both Agents to receive the selected modular-set rewards in the Encounter settlement, so that additional challenge is reflected in their XP and Loot.
38. As an Agent, I want a credited minion defeat to grant that Agent a Loot Drop based on the minion's printed health (2–4: L-1; 5–7: L-2; 8 or more: L-3), so that the game settles the per-Agent reward automatically.
39. As a player, I want a completed side scheme to grant 50 XP to both Agents, so that the implemented house rule is applied consistently and visibly.
40. As a player, I want both Agents to receive the loss XP and Loot Drop for the Encounter's difficulty (Standard I: 150 XP/L-2; Standard II: 200 XP/L-3; Expert I: 250 XP/L-4; Expert II and above: 300 XP/L-5), and to be offered one SHIELD Tech card from the shared eight-card display for that Agent's deck, so that a loss still advances the campaign as specified.
41. As a player, I want a lost Encounter not to mark its DZ complete or mark an Influence Slot, so that only a win advances H.E.R.O. progression.
42. As a player, I want an Aftermath view to itemize each settlement line by its source, so that I can understand the XP, drops and progression awarded.
43. As a player, I want settlement to commit when I leave the Aftermath view, so that reviewing the result does not award it repeatedly.
44. As a player, I want to undo a mistaken settlement from the run history, so that an attribution or result error can be corrected without editing stored campaign internals.
45. As a player, I want each Encounter result, roll and purchase retained in run history, so that the long campaign remains inspectable and auditable.
46. As a player, I want all Endeavor mode rolls to use the run's seeded random stream and record their purpose and result, so that the same run state can reproduce the same decisions.

### H.E.R.O. progression and Recruit

47. As an Agent, I want a victory in a Tier-C DZ to mark one of my Tier-C Influence Slots, so that Encounter progress advances my H.E.R.O. document.
48. As an Agent, I want a newly earned Influence Slot to reveal a hero from the next Hero Tier into the shared Candidate Pool, and, once that tier has a revealed hero, to offer the rulebook's alternative of a tier-appropriate Loot Drop instead of another reveal, so that progression follows the mode's choice rules.
49. As an Agent, I want the influence draw to be seeded and recorded, so that a reveal is reproducible and part of the run history.
50. As an Agent, I want to see the shared Candidate Pool and choose one eligible candidate when my three Tier-C slots are complete, so that I can Recruit a Tier-B hero.
51. As an Agent, I want the selected hero written into the next Hero-Tier cell of the same Reality and locked to that Reality, so that recruited heroes cannot be used elsewhere by default.
52. As an Agent, I want unchosen Candidates returned to the Influence Deck after a Recruit, so that revealed but unused heroes are not removed from shared supply.
53. As a player, I want all heroes implemented in the game to have a curated Hero Tier, with the original 31 retaining their rulebook tiers, so that I can use later heroes under the documented house rule.
54. As a player, I want the first slice to make Reality 01 DZ-1 through DZ-3 playable and to provide the rule data for all 60 Reality × DZ rows, so that the vertical slice is playable while the full map is ready for later milestones.

### Player-facing experience

55. As a player, I want an Endeavor shelf to create a run or resume an existing one, so that I can enter the mode without confusing it with an official box campaign.
56. As a player, I want clear navigation between Suit-Up, the Helicarrier, the H.E.R.O. document, deck management and Aftermath, so that each campaign task has an obvious home.
57. As a player, I want the Helicarrier to show both Agents' XP and the current shop state, so that I can make informed purchase and mission decisions.
58. As a player, I want to return from Aftermath to the Helicarrier with the settlement already saved, so that I can prepare for the next Encounter without repeating the previous one.
59. As a player, I want house-rule behavior (expanded hero roster and shared side-scheme XP) identified in the mode's information, so that I can distinguish it from the Endeavor rulebook.

## Implementation Decisions

- Endeavor is a first-class mode in this fork, but it does not refactor or replace the eleven official box campaigns.
- A new `@mc/endeavor` workspace package owns Endeavor run state, rules and static mode data. The client is its only application consumer. The Endeavor companion remains unchanged as a reference and is not called at build time or runtime.
- Keep `packages/engine` and `packages/content` unchanged. The mode composes game input through the existing generic campaign input contract and passes the finished game result back to its own settlement logic. Client integration is limited to mode registration, persistence registration and routing a completed Endeavor game to its Aftermath flow.
- Store one persistent run with two Agent profiles. The run owns each Agent's identity and deck copy, XP, unlocked Aspects, General Assets and progression; shared state owns the Asset Pool, shop, Influence Deck, Candidate Pool and achievement data.
- Preserve Asset identity by `(Aspect, Card Tier, card identity)` so one card in two Aspects or two Card Tiers is two independent supplies. The pool is the **printed catalogue of rulebook page 14**, not the companion's 322-entry table: 330 entries, one bucket per card, 640 copies (page 14's own headers total 645; four of them overcount their lines, and the lines win — see "Rules settled by ticket 03"). The companion stays a cross-check and a list of names to verify; nothing in the game reads it, and its Reward Table, starter packages and rule fixtures are ported deliberately where they encode a rule. Do not silently drop entries or make the game depend on the Nuxt application.
- Include every Reality × DZ record (60 total) in mode data. A coverage check must ensure each catalog entry is either mapped to a game card or explicitly classified as a legacy/special entry, every hero resolves to game content, and each DZ encounter reference resolves to a playable scenario. Only Reality 01 DZ-1 through DZ-3 are available in the first playable slice.
- Keep the rulebook's 31 Hero Tier assignments. Add every other implemented hero through a curated, reviewed Hero Tier table; do not infer tiers at runtime.
- Give each Agent a 40-card starting deck — 41 when the hero's identity set prints 16 cards, as Valkyrie's does, because the identity set is mandatory and the package is fixed: hero signature cards plus the fixed 25-card Aggression or Protection starter package. The two starting Aspects must differ as Suit-Up specifies. The run-owned deck is then held to the base game's 40–50 range (RRG v1.8, p. 49) with its identity set mandatory and at most 3 copies of a title. Bought or awarded cards enter General Assets and can be moved into the deck only if the Agent owns them and their Aspect is Basic, one the Agent has unlocked, or one the hero's own deckbuilding rule allows; an Asset moved into the deck counts toward that range.
- The starter package is dealt as owned Assets at Suit-Up, never drawn from the Asset Pool: each Agent owns 25 one-copy package cards (`source: "package"`, no bucket) while the pool keeps its printed quantities. So an Agent may own a title the pool also holds — the pool's two Haymakers plus the Aggression package's one are three owned copies a deck may hold, never a fourth. A bought card is an owned Asset with `source: "pool"` and the bucket's own Card Tier; every owned Asset lives in exactly one of the Agent's `deckAssets` and `generalAssets`, and the stored deck is rebuilt from them after every move.
- The shop has one Tier-B, one Tier-A and one Tier-S space, costs 250/500/1,000 XP, uses an Aspect D6 per space and persists its offers. A Restock does not reserve pool cards; a purchase does. Buying is gated by XP and the Agent's unlocked Aspect.
- Use one seeded RNG stream per Endeavor run for mode rolls, with each draw recorded by sequence, purpose and result. The game attempt has a deterministic seed stored with its launch configuration.
- Settle from the game outcome, per-seat minion-defeat summary, completed side schemes, selected modular sets and the DZ record. Settlement is visible as provenance lines and is committed once when the player leaves Aftermath; history must support undoing the latest settlement.
- Apply the explicit house rule that both Agents receive 50 XP for a completed side scheme. Do not imply that this is the Endeavor rulebook's per-Agent award.
- Persist runs in a dedicated IndexedDB database with schema and mode-data versions, revision-checked writes and incompatibility handling. Never silently migrate a run across a mode-data version change.
- Support one local session with both Agents seated. Online co-op, split seats and sync-worker changes are not required.
- Maintain this as a long-lived fork branch with upstream tracked separately. Do not add a feature flag; Endeavor is the product of this fork.

### Rules settled by ticket 02 (2026-12-08)

The questions that would otherwise have forced a later slice to invent behavior. Printed page numbers are the
rulebook's own; the base game's rules come from RRG v1.8 Appendix I.

| Question                              | Source                 | Wording                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Page  |
| ------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| Why 40 at the start, and may it grow? | Endeavor rulebook v2.2 | "Combine their hero deck with your chosen starter deck to form your 40 card starting deck."                                                                                                                                                                                                                                                                                                                                                                                                                                           | p. 3  |
| Do Assets go into the deck?           | Endeavor rulebook v2.2 | "All rewards gained are now available to be used in the agents deck, sold, traded, or added to their inventory."                                                                                                                                                                                                                                                                                                                                                                                                                      | p. 5  |
| What range does the deck obey?        | RRG v1.8, Appendix I   | "A player's deck consists of a minimum of 40 cards and a maximum of 50 cards. The identity card and any cards with the permanent keyword are not counted as part of this number."                                                                                                                                                                                                                                                                                                                                                     | p. 49 |
| What must the deck always include?    | RRG v1.8, Appendix I   | "A player's deck must include each of the identity-specific cards associated with their chosen identity card. The exact quantity of each card included in that identity set must be included in the deck."                                                                                                                                                                                                                                                                                                                            | p. 49 |
| Are Aspects per Agent?                | Endeavor rulebook v2.2 | "To individually unlock either Justice or Leadership aspect, agents must spend 2500 XP each."                                                                                                                                                                                                                                                                                                                                                                                                                                         | p. 10 |
| When is a locked-Aspect card allowed? | Endeavor rulebook v2.2 | "Q: Do I need to have all aspects unlocked when playing as Gamora, Adam Warlock, or Spider-Woman? A: No. These 3 heroes are allowed to use locked aspect cards for deck-building."                                                                                                                                                                                                                                                                                                                                                    | p. 15 |
| Is SHIELD Tech a loss reward?         | Endeavor rulebook v2.2 | "**Encounter Loss (+S.H.I.E.L.D. Tech Card):** Standard I: 150 XP, L-2 · Standard II: 200 XP, L-3 · Expert I: 250 XP, L-4 · Expert II+: 300 XP, L-5"                                                                                                                                                                                                                                                                                                                                                                                  | p. 6  |
| How does the Tech card work?          | Endeavor rulebook v2.2 | "Tech assets are obtainable only after losing an encounter. On the Tech display, add the 8x "S.H.I.E.L.D. Tech" cards. These are temporary assets that are returned after a victorious encounter." … "each agent may add one normal Tech asset to their deck for the upcoming encounter. If you lose a second time (consecutively), you may upgrade this asset to an Enhanced Tech asset by flipping it, or replacing it from the display for another." … "* There should never be more than 1 S.H.I.E.L.D. Tech asset in each deck." | p. 10 |

1. **Deck size.** An Agent's deck is never smaller than 40 and never larger than 50 counted cards, identity and
   permanents excluded, with its identity set at its printed quantities and at most 3 copies of a title. The starter deck
   is 40 when the identity set is 15 cards; Valkyrie's identity set prints 16, so her starting deck is 41 — the identity
   set wins over the rulebook's "40", and 41 is legal inside the range. Assets added later may take the deck to 50.
   Because Assets count, an Agent may also remove owned starter cards down to the floor to make room. The identity set
   never leaves. (That removal allowance is the owner's reading of "available to be used in the agents deck", not a
   quoted sentence.)
2. **Aspect gating of deck-building.** A card may enter the deck only if its Aspect is Basic, one the Agent has unlocked,
   or one the hero's own deckbuilding rule allows. Buying stays gated by the Agent's unlocked Aspects (Basic is one of
   them from Suit-Up). This replaces the design document's assumption that buying is gated and deck-building is not.
   Gamora, Adam Warlock and Spider-Woman keep their printed exceptions; the rulebook's F.A.Q. waives the unlock
   requirement, not their identity rule.
3. **SHIELD Tech is in the first slice.** A shared eight-card Tech display. After a loss each Agent may take one normal Tech
   card into their deck for the next Encounter; a second consecutive loss may flip it to its Enhanced side or swap it from
   the display; a victory returns it. Never more than one per deck, and as a permanent it never counts toward 40–50.

The seams these rules impose on later tickets (run-level validation in 04, the seat's aspect-exempt but size-counted
grants in 05, and the Tech state and settlement in 07) are recorded in ticket 02.

### Rules settled by ticket 03 (2026-12-08)

The Asset Pool and the Helicarrier's restock, as the printed page and the owner settled them. Everything below is
enforced by `packages/endeavor`'s data tests; the numbers are page 14 of the rulebook v2.2.

| Question                     | Source                                   | Decision                                                                                                                                                                                                                                                                                 | Page   |
| ---------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| What is the pool?            | Endeavor rulebook v2.2, "The Asset Pool" | The printed page, not the companion's 322-entry table: **330 entries**, one bucket per card, `(Aspect, Card Tier, card id)`.                                                                                                                                                             | p. 14  |
| How many copies?             | same                                     | **640** listed copies. The page's sixteen headers sum to **645**, but four headers overcount their own lines (`basic A` 35/34, `basic B` 43/42, `protection S` 36/34, `protection A` 42/41); the lines are the cards a player takes, so the lines win and the headers stay as checksums. | p. 14  |
| Which Asset is which bucket? | same                                     | One bucket per card: `Spider-Man Peter P.` prints in Basic A (`27049`) and Justice A (`04045`) as two different cards.                                                                                                                                                                   | p. 14  |
| Copies per card              | same                                     | "No more than 3 of any card in the asset pool." Eighteen entries print `0` (the Clearance Level deck's cards); they stay in the catalogue.                                                                                                                                               | p. 14  |
| What does a restock roll?    | Endeavor rulebook v2.2, "Assets"         | One D6 per space, B then A then S: 1 Basic, 2 Protection, 3 Leadership, 4 Aggression, 5 Justice, **6 the Agent's choice**.                                                                                                                                                               | p. 6   |
| What a 6 leaves              | same                                     | The space waits `unresolved` until the Agent names an Aspect; the run never picks for them.                                                                                                                                                                                              | p. 6   |
| Which card is offered?       | same + "Loot Drops" fallback             | A quantity-weighted draw over the copies left in the rolled Aspect at the space's Card Tier; when that bucket is empty, the chain falls **S→A→B→C, A→B→C, B→C**, and a fully drained chain leaves the space `empty`.                                                                     | p. 6–7 |
| Does an empty space pay XP?  | Endeavor rulebook v2.2, "Shop"           | **No.** The rulebook prices Buy, Sell, Learn and R&D only; XP compensation belongs to Loot Drops. Paying it here would mint XP from a free action.                                                                                                                                       | p. 6   |
| Does Restock reserve copies? | owner decision, 2026-12-08               | **No.** Restock reads the pool and writes the shop, the RNG and the roll log; a purchase (ticket 04) takes the copy.                                                                                                                                                                     | —      |
| Where is the state kept?     | owner decision, 2026-12-08               | In the run: `shared { assetPool, shop, rng, rolls }`, record schema 2, mode version "2". A run from another version is deleted, not migrated.                                                                                                                                            | —      |
| Is the draw reproducible?    | owner decision, 2026-12-08               | Yes: the engine's seeded mulberry32 (`RngState`) advanced exactly once per draw, and one `Roll { n, purpose, value, result }` per draw. Same run plus same state ⇒ identical shop.                                                                                                       | —      |

Two consequences worth writing down because later tickets read them:

- **A purchase can find its offer gone.** Restock reserves nothing, so the other Agent may buy the last copy of an
  offered card before the first Agent acts. Ticket 04 must handle an offered card whose bucket is at zero.
- **An unresolved space is legal to leave behind.** Launching does not require a resolved shop; the rulebook's reset
  obligation comes before the _next_ mission (ticket 07).

### Rules settled by ticket 04 (2026-12-08)

Ownership and the run-level deck. The rule text is ticket 02's; this is how the record carries it.| Question | Source | Decision | Page |
| ----------------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| What is an owned Asset? | owner decision, 2026-12-08 | One card an Agent owns, identified by `(cardId, CardTier, source)`. `source` is `"pool"` (with the bucket's own Card Tier) or `"package"` (no bucket). The source is what keeps a package card out of the pool's counts. | — |
| Where does the starter package come from? | Endeavor rulebook v2.2, "Suit-Up" | Suit-Up deals its 25 cards as owned Assets; the Asset Pool takes nothing out, so it keeps its 640 printed copies. An Agent may therefore own a title the pool also holds. | p. 3 |
| What does a purchase do? | rulebook v2.2, "Buy" | Takes one copy from the **card's own bucket** (not the space's tier, which falls), charges 250 / 500 / 1,000 XP by the space, appends the Asset to General Assets, marks the space `sold` and writes one `purchase` run event. A refused purchase writes nothing at all. | p. 6 |
| Which rules judge a run deck? | ticket 02 + RRG v1.8, Appendix I | Ownership; the Aspect gate (Basic, an unlocked Aspect, or the hero's own deckbuilding rule); 40–50 counted cards; the identity set at its printed quantities; at most 3 copies of a printed title. Permanents and the identity do not count. Every move refuses to leave the deck illegal, so a stored run is always legal. | p. 49 |
| Where do moves live? | owner decision, 2026-12-08 | `deckAssets` holds the owned Assets in the deck and `generalAssets` the ones outside it; every owned Asset is in exactly one list, and `deck` is rebuilt from the identity set plus `deckAssets` after every write. Equipping and cutting a starter card are the same move seen from two sides. | — |
| What does the run record? | owner decision, 2026-12-08 | A new append-only `history: RunEvent[]` (`purchase`, `equip`, `unequip`, with the caller's timestamp and machine-readable detail). `shared.rolls` keeps its job: a roll is a draw, an event is a decision. | — |
| Where is the state kept? | owner decision, 2026-12-08 | Record schema 2 → 3. The mode version stays `"2"`: the catalogue, packages and tiers are unchanged, only the record's shape moved. A run of another schema is still deleted, not migrated. | — |

### Rules settled by ticket 05 (2026-12-09)

The Reality × DZ map and the launch seam. The printed row is the rewards chart; the encounters and influence columns are
the H.E.R.O. document.

| Question                                         | Source                                     | Decision                                                                                                                                                                                                                                                                                                                       | Page      |
| ------------------------------------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| Where do the 60 rows come from?                  | Endeavor rulebook v2.2, "Rewards"          | The chart prints six Realities × ten DZs, each with a difficulty, an XP award and three Loot Tiers. All 60 are transcribed literally in `data/realities.ts`; only Reality 01 DZ-1..3 are playable in this slice.                                                                                                               | p. 6      |
| Which encounters does a DZ offer?                | H.E.R.O. document, "Influence"             | The document prints five lists: DZ-6 carries DZ-1's, DZ-7 DZ-2's, DZ-8 DZ-3's, DZ-9 DZ-4's and DZ-10 DZ-5's. The data keeps one list per printed group and maps the DZ to it, never ten copies.                                                                                                                                | pp. 9A–9B |
| What is `DZ 4/5` and `DZ 9/10`?                  | H.E.R.O. document, the column headers      | They are the Tier-B and Tier-S middle influence slots: either DZ marks one checkbox. `INFLUENCE_SLOTS` holds the two acceptable numbers, not a hybrid DZ id.                                                                                                                                                                   | pp. 9A–9B |
| Which game rules does a printed difficulty mean? | rulebook v2.2, "Rewards" + The Hood insert | Standard → standard mode; Standard II → standard with The Hood's Standard II set; Expert → expert; Expert II → expert with Standard II and Expert II; Heroic I–III → expert with both alternative sets plus the heroic level (the rulebook's "Heroic Mode (using Expert II)"). The mode's own Heroic variant stays open (§10). | p. 6      |
| What is a launch?                                | owner decision, 2026-12-09                 | A `CampaignGameInput` with `campaignId: "endeavor"` and `nodeId: <run id>/R-01/DZ-2/1`; both Agents' run decks as seats, off-Aspect copies granted `deckSize: "counted"`, the DZ's modular sets, and one attempt seed drawn from the run's stream and logged.                                                                  | —         |
| How is the attempt found again?                  | owner decision, 2026-12-09                 | The run stores `activeAttempt`; a finished game carries only `campaignId` + `nodeId`, so Game over looks the run up by node id. Ticket 06 settles it and clears the attempt.                                                                                                                                                   | —         |
| Which modular sets pay rewards?                  | rulebook v2.2, "Modular Sets"              | The launch sends exactly the scenario's printed sets (its required count, `ENCOUNTER_MODULAR_SETS`), never a shorter or different list. Up to two pay Endeavor rewards; the two highest M tiers are the default, and where an encounter brings three the player may choose another pair.                                       | p. 6      |
| Where is the state kept?                         | owner decision, 2026-12-09                 | Record schema 3 → 4 for `activeAttempt`; mode version stays `"2"` (the pool, packages and tiers are unchanged). A run of another schema is still deleted, not migrated.                                                                                                                                                        | —         |

### Rules settled by ticket 06 (2026-12-09)

Victory settlement, the Loot Drop chain and the Aftermath. The Reward Table is printed p. 5; the Aspect Roll and the
fallback are pp. 5–7; the victory row is the rewards chart.

| Question                       | Source                                       | Decision                                                                                                                                                                                                                                                                                | Page   |
| ------------------------------ | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| What does a Loot Drop roll?    | Endeavor rulebook v2.2, "Loot Drops"         | One D6 against the 6 × 8 Reward Table: rows are the die faces, columns L-1…L-8. A cell is `nothing`, a Tier C Basic card, a Tier B/A/S card roll, or Shawarma. The table is `data/rewardTable.ts`, transcribed from the page.                                                           | p. 5   |
| Which copy is the authority?   | same, checked against the companion          | The page wins. It disagrees with the companion's `REWARD_TABLE` in exactly one cell: at a D6 of 2 on L-3 the page prints **Tier C Basic**, the companion a Tier B Roll. The page's value is implemented and the test pins that cell so the companion cannot be copied back in silently. | p. 5   |
| What does the Aspect Roll do?  | Endeavor rulebook v2.2, "Assets"             | The same D6 the shop uses: 1 Basic, 2 Protection, 3 Leadership, 4 Aggression, 5 Justice, **6 the Agent's choice**. A 6 is never auto-picked; the drop waits for the Agent.                                                                                                              | p. 6   |
| What is the downward chain?    | rulebook "Loot Drops"; project reading       | The page says "you may take from any tier lower than that which was rewarded"; the project reads that as one Card Tier down **at the same Aspect** (the chain ticket 03 settled for the shop): S→A→B→C, A→B→C, B→C; C is terminal. The first tier with a copy is the drop's bucket.     | p. 5–7 |
| When the whole chain is empty  | same                                         | **XP Compensation: 100 XP**, or **50 XP** when the reward was the Tier-C Basic card.                                                                                                                                                                                                    | p. 5–7 |
| What is `nothing`?             | same, the Reward Table                       | A real result: no card and no compensation, shown as its own line.                                                                                                                                                                                                                      | p. 5   |
| Shawarma supply                | same, "Loot Drops"/"Suit-Up"; owner decision | Finite and shared by the run, outside the Asset Pool; the first copies pay the card, later results pay 100 XP. The page prints no count, so **10** (the companion's count and the physical supply) is the owner's decision, recorded here.                                              | p. 5–7 |
| The victory row                | Endeavor rulebook v2.2, rewards chart        | The row's XP and its three Loot Tiers, **to each Agent**. Already transcribed by ticket 05.                                                                                                                                                                                             | p. 6   |
| When is settlement worked out? | owner decision, 2026-12-09                   | When the player presses **Continue** on Game over (the screen that holds the result), not when the villain falls. Leaving Game over without pressing it abandons the attempt, as ticket 05 allows for a replaced launch.                                                                | —      |
| Draft or immediate award       | owner decision, 2026-12-09                   | A **Settlement draft**: computed and persisted on the run, awarding nothing. One draft per attempt; pressing Continue again opens the existing draft and draws nothing.                                                                                                                 | —      |
| What is drawn once             | owner decision, 2026-12-09                   | Every D6 — each Reward Table roll and each Aspect Roll — advances `shared.rng` and appends to `shared.rolls` when the draft is made, so a reload never re-rolls.                                                                                                                        | —      |
| What is decided later          | owner decision, 2026-12-09                   | The card pick, and therefore the fallback and the compensation: the bucket is read **when the drop is reached**, against the pool minus this draft's earlier picks. Two drops cannot claim one last copy.                                                                               | —      |
| Order and decline              | owner decision, 2026-12-09                   | Fixed: Agent 1's three then Agent 2's three, in the row's printed Loot Tier order. Only the next unresolved drop accepts a choice. A drop is never declined; the only choices are the 6's Aspect and which card to take.                                                                | —      |
| Leaving the Aftermath          | owner decision, 2026-12-09                   | Its own exit commits the draft once. Any other way off (browser back, a reload) leaves it pending; the run cannot shop or launch until it is settled (`launchCheck` refuses `settlement_pending`).                                                                                      | —      |
| A loss or a concession         | owner decision, 2026-12-09                   | Writes nothing in this ticket. Game over says the loss settlement arrives with ticket 07 and returns to the hub, leaving `activeAttempt` in place.                                                                                                                                      | —      |
| History and undo               | owner decision, 2026-12-09                   | One `settle` event per settled Encounter, with the attempt, outcome, seed, roll range and what each Agent gained. Undo is shaped by the event but **not built: no ticket owns the action yet** (story 44).                                                                              | —      |
| Where is the state kept?       | owner decision, 2026-12-09                   | Record schema 4 → 5 for `shared.shawarma` and `pendingSettlement`; mode version stays `"2"` (the Reward Table and the supply are new data, not changed data). A run of another schema is still deleted, not migrated.                                                                   | —      |

## Testing Decisions

- Test observable behavior at the highest useful seams. Tests should assert what a player can observe in the run, game configuration, settlement, history and rendered pages—not private reducer steps, storage record layout or component implementation details.
- **Primary headless lifecycle integration:** drive the public Endeavor flow from Suit-Up through shop/Loot and DZ selection, build a real game configuration, run a deterministic Encounter through the existing engine test harness, settle its actual outcome/events/summary, persist and reload the run, and assert the resulting Agent state, rewards, progression and history. Cover a victory path through DZ-1 to DZ-3 and Recruit, plus a loss path and per-Agent minion credit. Use fixed seeds so failures reproduce.
- **Browser acceptance:** one Playwright user journey creates the two-Agent run, visits the Helicarrier, enters an Encounter, sees its Aftermath and returns to the saved run; reload once to verify visible campaign state persists. Assert visible outcomes and navigation, not Lit internals.
- **Mode data and economy coverage:** exercise the public catalog/data boundary to ensure all 60 DZ records are complete, scenario IDs resolve, all implemented heroes have a curated tier, each Asset identifier is resolved or explicitly classified, pool quantities and bucket identity are preserved, and all supplied companion fixtures for Loot/fallback/shop behavior match.
- **Rule examples at the run boundary:** verify shop costs and gating, no reservation before purchase, Loot Table and Aspect Roll outcomes, lower-tier fallback and XP Compensation, Shawarma exhaustion, minion health bands, side-scheme house-rule XP, loss rewards, the deck's 40–50 range and its Aspect gate, the one-SHIELD-Tech-per-deck cap, seeded replay, idempotent settlement and undo.
- Prior art is the game's official campaign end-to-end tests, which compose between-game state, build and play a real game, then fold the outcome back into a campaign; the deterministic headless game driver; existing client campaign-service tests; and the client Playwright suite.
- The two agreed seams are the headless lifecycle integration and one Playwright journey. Do not multiply tests across lower-level implementation seams unless a concrete failure cannot be localized through these boundaries.

## Out of Scope

- Online co-op, split Agents across devices, or any sync-worker protocol change.
- Playing all six Realities in the first slice. All 60 DZ records are in the data scope, but later Reality UI and progression are deferred.
- Asset selling, R&D, learning/unlocking new Aspects, Clearance Levels, Achievements, Mastery Units/loadouts and Trade; these are later milestones.
- Extending the printed 330-entry Asset Pool or inventing new starting quantities.
- Retiring, migrating or turning `MC-endeavor-companion` into a runtime dependency.
- Refactoring the official box-campaign graph or changing the generic engine/content packages. Reopen this constraint only if an integration requirement cannot be expressed through existing contracts.
- Manual dice entry or unseeded mode rolls.
- Implementing the Endeavor-specific Heroic variants in this first slice; Reality 01's initial DZs use their listed modes. The later-mode discrepancy remains to be resolved before those DZs become playable.

## Further Notes

- Story 12 (keeping a run written for another version of the mode's data readable and marked incompatible) is deferred by the owner (2026-12-08): no runs exist yet, and a run left over from another version is deleted instead. The run record still carries its version fields so the behaviour can be added if the fork is ever released.
- The canonical domain terms are `docs/endeavor-glossary.md`; the broader architecture and the rationale for these decisions are in `docs/endeavor-mode-design.md`.
- Campaign-layer rules come from the Endeavor rulebook v2.2 and the owner's transcribed notes. The base Marvel Champions game remains governed by the repository's RRG v1.8 and official rulings. The Endeavor mode is fan-made and is not an FFG campaign.
- The extended Hero Tier table and shared side-scheme XP are house rules. The printed 330-entry Asset Pool remains frozen, so later heroes can be recruited but cannot gain Assets outside that pool in this slice.
- Endeavor deck building and loss rewards were settled by ticket 02 (2026-12-08): a 40–50 counted deck, deck-building gated by unlocked Aspects, and SHIELD Tech in the first slice. The rules and the quoted sources are in "Rules settled by ticket 02" above.
- The Asset Pool and the Helicarrier's Restock were settled by ticket 03 (2026-12-08): the printed page is the pool (330 entries, bucket per card, 640 copies), the shop's three spaces roll a D6 each, a 6 waits for the Agent, and an empty chain leaves the space empty rather than paying XP. The checksums and the four overcounting headers are in "Rules settled by ticket 03" above.
- The mode's Heroic difficulty differs from the engine's official Heroic behavior. Resolve how to express that difference before making the relevant later DZs playable.
- The companion's Asset catalog is a cross-check, not a source: ticket 03 (2026-12-08) diffed it against the printed page and found 31 entries the page does not print, 90 printed cards it misses, 79 quantity disagreements and 55 names repeated across buckets. Its name-based identifiers are the same drift seen from another side (`Barrier`→`Energy Barrier`, `Gentry`→`Sentry`). Nothing enforces coverage against it.
- Use the Endeavor Rulebook v2.2 and the companion's transcribed tables to verify the 60 encounter mappings and reward rows. The companion's currently implemented shop behavior is a reference and a fixture source, not a dependency or authority where it conflicts with the rulebook.
