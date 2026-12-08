# 03: Restock the Helicarrier from the shared Asset Pool

**What to build:** A player can open the Helicarrier and restock its three persistent shop spaces from Endeavor's shared Asset Pool, including seeded Aspect rolls and explicit Agent's Choice resolution.

**Blocked by:** 01 — Create and resume a two-Agent run

**Status:** ready-for-agent

- [x] The shared Asset Pool starts with the rulebook's printed catalogue on page 14 - 330 entries and 640 copies,
      every printed header recorded as a checksum (four of them overcount their own lines; see the comment below) - with
      availability bucketed by Aspect, Card Tier and card identity.
- [x] Every catalogue entry resolves to a player card in the game's content at the Aspect the page prints, asserted by a data test so drift fails loudly rather than being silently dropped.
- [x] The Helicarrier always presents one Tier-B, one Tier-A and one Tier-S space with its state (unrestocked, unresolved, offered or empty) and the correct purchase costs visible.
- [x] Restock requires confirmation and performs one seeded D6 Aspect Roll per space; a result of 6 remains unresolved until the player chooses an Aspect.
- [x] Resolved spaces draw an offer from the matching pool bucket, weighted by the copies that remain, falling down the tier chain as the Endeavor rules specify and showing the space empty rather than paying XP when the chain is exhausted.
- [x] Restock state, the run's random state and every draw are persisted in the run; opening the Helicarrier neither rerolls offers nor draws from the run's random stream, and Restock does not reserve or decrement pool quantities.
- [x] Tests verify the public shop behavior, pool quantities and bucket identity against the printed catalogue's own per-bucket checksums.

## Plan

_Decisions settled with the owner on 2026-12-08. They are not open for re-litigation inside this ticket._

### Why the numbers in this ticket changed

The ticket and the spec said "322-entry catalog", copied from the companion. Reading printed page 14 of the rulebook
(v2.2) against the companion's `assetPoolCatalog.ts` shows the companion is not a faithful transcription:

|                                                                | Printed page 14         | Companion                                                                     |
| -------------------------------------------------------------- | ----------------------- | ----------------------------------------------------------------------------- |
| Entries                                                        | **330**                 | 322                                                                           |
| Copies in the pool                                             | **645**                 | 596                                                                           |
| Buckets                                                        | 16, one bucket per card | 322, with **55 names repeated** across buckets                                |
| Entries not on the page                                        | —                       | **31** (`Gentry`, `The Bros!`, `Honor Card`, `Crew Boots`, `Clarion Call`, …) |
| Printed cards missing                                          | —                       | **90** (`Air Supremacy`, `Field Agent`, `Drop Kick`, `She-Hulk`, …)           |
| Quantity disagreements                                         | —                       | **79**                                                                        |
| Buckets above the page's own "no more than 3 of any card" rule | 0                       | **9** (`Concussive Blow` 6, `Avengers Tower` 6, `Target Acquired` 6, …)       |

Where the two disagree the printed page agrees with the game's `@mc/content`: `Quake` is Justice, `Avengers Tower`
Basic, `Adam Warlock` Leadership, `Moondragon` Protection (`Nerves of Steel`), `Sky-Cycle` and `Teamwork` Leadership. The
companion has twelve standard-Aspect errors and thirteen of its sixteen buckets miss their printed header total.

The companion's 17 "name-as-code" placeholders are therefore not a modelling problem to solve but evidence of the same
drift: `Barrier`→`Energy Barrier`, `The Bros!`→`The Bifrost`, `Gentry`→`Sentry`, `Scanne Tac`→`Scare Tactic`,
`Perseverence`→`Perseverance`, `Moon Dragon`→`Moondragon`. `50035b` `Stealth` is a flip face of `50035a` `Assault`, not a
card.

### The pool is the printed page, and it resolves completely

The owner asked whether any printed Asset has no card in this repository. Checked exhaustively on 2026-12-08 by
resolving all 330 printed names against every card record in `@mc/content` (name, subtitle and hero face names, then the
printed Aspect to disambiguate reprints):

| Check                                                              | Result |
| ------------------------------------------------------------------ | ------ |
| Printed names with no matching card in `@mc/content`               | **0**  |
| Entries resolving to a card that is **not** in `PLAYABLE_CARDS`    | **0**  |
| Entries whose printed Aspect differs from the card's own `aspect`  | **0**  |
| Entries resolving to a non-player card (identity, villain, minion) | **0**  |
| Two entries sharing a `(tier, cardId)` bucket after resolution     | **0**  |

So there is no list of missing Assets to keep: every printed entry is a real, playable player card, and the printed
Aspect is the card's own Aspect in every case. `(tier, cardId)` is _not_ a sufficient bucket key, though — the page puts
`Spider-Man Peter P.` in Basic A **and** Justice A. The key is `(Aspect, Card Tier, cardId)`, and because each bucket
resolves to the printing whose Aspect matches the page, those two entries are genuinely different card ids
(`27049` Basic, `04045` Justice) rather than one card in two buckets. `Spider-Man Miles M.` is the same story in Basic S
and Protection A (`13019`, `27011`).

Reprints are the one open texture: 48 printings of `Energy`, 47 of `Genius`, 47 of `Strength` and so on. A pool entry
names a _title in a bucket_, so the data file records one canonical printing per entry — the lowest card id, i.e. the
earliest pack. That matches how this repo already treats reprints (`CATALOG_REPRINTS` in `@mc/content`), and it keeps
the pool independent of which packs a player owns, which the mode does not model.

### Decisions this plan follows

| Topic                | Decision                                                                                                                                                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pool source          | **The printed page is authoritative**: 330 entries, 645 copies, one bucket per card. The companion is a cross-check and a list of names to verify, never a data source. Card Tiers, quantities, Aspects and bucket membership all come from page 14.                                  |
| Bucket identity      | `(Aspect, Card Tier, cardId)`; the bucket carries its own Aspect as mode data rather than deriving it from the card, because the rulebook assigns the bucket. Uniqueness is asserted at that key.                                                                                     |
| Entry classification | Every entry is a real card and playable, so there is no "unavailable" class to build. The data test still asserts each entry resolves to a player card in `PLAYABLE_CARDS`, so drift fails loudly instead of silently.                                                                |
| Record shape         | The run gains `shared { assetPool, shop, rng, rolls }`. `ENDEAVOR_RECORD_SCHEMA` 1→2 and `ENDEAVOR_MODE_VERSION` "1"→"2"; a run from an older version is deleted, not migrated (owner decision, 2026-12-08).                                                                          |
| Seeding              | `suitUp` writes the full 645-copy pool, three unrestocked spaces, the RNG at the run's seed and an empty roll log. A run is complete the moment it exists.                                                                                                                            |
| Space state          | A space is always one of `unrestocked`, `unresolved` (rolled 6, waiting for the Agent's choice), `offered` (Aspect and card) or `empty` (Aspect known, no copy anywhere down the chain). Cost is derived from the tier, never stored.                                                 |
| Offer draw           | Quantity-weighted over remaining copies, matching a shuffled physical stack: a six-copy card is six times as likely as a one-copy card. One RNG draw per offered space.                                                                                                               |
| Aspect gating        | Restock never consults an Agent's unlocked Aspects; offers are shared and Aspect-neutral. Gating is a purchase rule (ticket 04).                                                                                                                                                      |
| Empty buckets        | The shop uses the loot rule's downward chain only (B→C, A→B→C, S→A→B→C). It does **not** pay XP compensation — the rulebook prices only Buy, Sell, Learn and R&D, and paying XP for a free action would mint XP. A space with nothing available stays `empty`.                        |
| Restock trigger      | Manual and confirmed in this ticket, from the Helicarrier. The rulebook's post-debrief obligation (reset is mandatory after a success, optional after a loss) and any non-manual trigger are deferred to the settlement ticket. The owner expects Restock to stop being manual later. |
| Determinism          | The run stores the engine's `RngState` (`{ value, draws }`) and an append-only roll log; a restock appends one entry per draw with its sequence, purpose, value and result. Same run plus same state ⇒ identical shop.                                                                |
| Client               | `/endeavor/hub` grows into the Helicarrier: three spaces with costs, both Agents' XP, Restock with a confirmation, and the "Your Choice" dialog. **No Buy** (ticket 04).                                                                                                              |
| Service write        | `EndeavorService` gains one write method over `putIfRevision`, reporting a conflict rather than overwriting. Nothing else in the service changes.                                                                                                                                     |
| Companion tests      | Port the fixtures that assert a _rule_; rewrite or drop any that assert a _number_ from the drifted catalogue. The pool-integrity test becomes the thing that would have caught this.                                                                                                 |

### The catalogue, bucket by bucket

Printed header totals from page 14; the entry count and copy sum come from the transcription. **Four buckets need one
re-read each during implementation** — `basic A`, `basic B`, `protection S`, `protection A` read 1–2 copies short of
their printed header, which is one misread digit in each, not a missing line (the bucket boundaries were verified). The
data test asserts the _header_ totals, so a misread digit fails the build rather than shipping.

| Aspect     | Tier |  Header | Entries | Sum | Note    |
| ---------- | ---- | ------: | ------: | --: | ------- |
| basic      | S    |      23 |      24 |  23 | ✓       |
| basic      | A    |      35 |      21 |  34 | re-read |
| basic      | B    |      43 |      16 |  42 | re-read |
| basic      | C    |      44 |      23 |  44 | ✓       |
| protection | S    |      36 |      22 |  34 | re-read |
| protection | A    |      42 |      22 |  41 | re-read |
| protection | B    |      46 |      18 |  46 | ✓       |
| leadership | S    |      38 |      23 |  38 | ✓       |
| leadership | A    |      48 |      28 |  48 | ✓       |
| leadership | B    |      50 |      17 |  50 | ✓       |
| aggression | S    |      35 |      22 |  35 | ✓       |
| aggression | A    |      38 |      19 |  38 | ✓       |
| aggression | B    |      46 |      19 |  46 | ✓       |
| justice    | S    |      35 |      21 |  35 | ✓       |
| justice    | A    |      40 |      19 |  40 | ✓       |
| justice    | B    |      46 |      16 |  46 | ✓       |
| **total**  |      | **645** | **330** | 640 |         |

Eighteen cards print a quantity of `0` — they are the Clearance Level deck's cards, set aside and not in the pool:
`Agent 13`, `Dum Dum Dugan`, `Government Liaison`, `Helicarrier`, `Mockingbird`, `Nick Fury`, `Sky Destroyer`,
`War Machine`, `Brother Voodoo`, `Black Widow`, `Maria Hill`, `The Triskelion`, `Captain America`, `Brawn`,
`Agent Coulson`, `Monica Chang`, `Spider-Woman`, `Quake`. They stay in the catalogue at `0` so the bucket totals match the
page and a later milestone can turn them on.

The transcription to build `assetPool.ts` from, in printed order (`name (quantity)`, one bucket per line):

```
basic/S:      Agent 13 (0), Avengers Mansion (2), Blade (1), Dum Dum Dugan (0), Endurance (2), Energy (2),
              Cosmo (1), Down Time (2), Genius (2), Government Liason (0), Heimdall (1), Helicarrier (0),
              Ironheart (1), Lockjaw (1), Machine Man (1), Mockingbird (0), Nick Fury (0), Sky Destroyer (0),
              Spider-Man Miles M. (1), Strength (2), Symbiote Suit (2), The Sorcerer Supreme (1), Venom (1),
              War Machine (0)
basic/A:      Assess The Situation (3), Avengers Tower (1), C.I.T.T (1), Deft Focus (2), Drax (1), Gamora (1),
              Ghost Spider (1), Groot (1), Knowhere (1), Martinex (1), Meditation (3), Quincarrier (1),
              Ready To Rumble (3), Rocket Raccoon (1), Side Holster (2), Sidearm (3), Spider-Man Hobie B. (1),
              Spider-Man Peter P. (1), Star-Lord (1), Target Acquired (3), The Power in All of Us (2)
basic/B:      Across The Spider-Verse (1), Adrenaline Rush (3), Crew Quarters (2), Cosmic Alliance (3),
              Earth's Mightiest Heroes (3), Enhanced Awareness (3), Enhanced Physique (3), Enhanced Reflexes (3),
              First Aid (2), Godlike Stamina (3), Honorary Avenger (3), Honorary Guardian (3), Pulse Grenade (3),
              Recuperation (3), Team-Building Exercise (3), The Bifrost (1)
basic/C:      Athletic Conditioning (1), Beat 'Em Up (1), Booster Boots (3), Civic Duty (1),
              Daughters of Thanos (2), Emergency (1), Espionage (3), Flora and Fauna (2), Haymaker (2),
              Hit and Run (3), Invulnerability (1), Order and Chaos (2), Plan B (2), Plasma Pistol (3),
              Reboot (3), Resourceful (1), Spiritual Meditation (3), Swarm Tactics (2), Tenacity (3),
              To the Rescue! (1), Two Against The World (2), Warning (1), Web Of Life And Destiny (1)
protection/S: Brother Voodoo (0), Black Widow (0), Clea (1), Defiance (3), Energy Barrier (3), Hard to Ignore (2),
              Indomitable (2), Iron Fist (1), Jacosta (1), Med Team (2), Nerves of Steel (2), Preemptive Strike (3),
              Preservation (1), Silk (1), Starhawk (1), Tackle (2), The Night Nurse (1), The Gardener (1),
              The Power of Protection (2), Unflappable (2), Victor Mancha (1), What Doesn't Kill Me (2)
protection/A: Anticipation (3), Armored Vest (1), Charlie-27 (1), Counter-Punch (2), Deflection (3),
              Desperate Defense (3), Electrostatic Armor (2), Fighting Fit (3), First Hit (3), Get Behind Me! (2),
              Jump Flip (2), Martyr (1), Momentum Shift (2), Moondragon (1), Never Back Down (3), Nova (1),
              Protector (1), Shield Spell (1), Spider-Man Miles M. (1), Spider-UK (1), Subdue (3), Warlock (1)
protection/B: Bait and Switch (2), Dauntless (3), Defensive Stance (1), Defensive Training (2), Ever Vigilant (3),
              Expert Defense (2), Flow Like Water (2), Hard Knocks (3), Leading Blow (3), Multiple Man (3),
              Muster Courage (3), Perseverance (3), Return The Favor (3), Second Wind (2), Shake It Off (3),
              Side Step (2), Stand Together (3), True Grit (3)
leadership/S: Ant-Man (1), Band Together (3), Black Knight (1), Command Team (2), Eternity (1), Get Ready (2),
              Hawkeye Clint B. (1), Hawkeye Kate B. (1), Innovation (2), Inspired (3), Iron Man (1), Kaluu (1),
              Make the Call (3), Maria Hill (0), Rapid Response (2), Ready for Action (3), Regroup (3),
              Strength In Numbers (3), Stinger (1), Squirrel Girl (1), The Power of Leadership (2),
              The Triskelion (0), White Tiger (1)
leadership/A: Adam Warlock (1), Avengers Assemble (3), Black Panther (1), Beta Ray Bill (1), Call for Aid (3),
              Captain America (0), Captain Marvel (1), Falcon (1), Giant-Man (1), Go Down Swinging (3), Goliath (1),
              Guardians Of The Galaxy (2), Lead From The Front (3), Major Victory (1), Mass Attack (3),
              Mighty Avengers (2), Morale Boost (3), Power Man (1), Reinforced Suit (3), Ronin (1), Sneak Attack (3),
              Summoning Spell (1), Team Training (2), U.S. Agent (1), Vision (1), Welcome Aboard (3), Wonder Man (1),
              Yondu (1)
leadership/B: Air Supremacy (3), All for One (3), Blaze Of Glory (3), Comms Implant (3), Inspiring Presence (3),
              Joining Forces (3), Laser Blaster (3), Last Stand (3), Leadership Training (2), Moxie (3),
              Power Gloves (3), Quinjet (3), Save The Day (3), Sky Cycle (3), Target Practice (3), Teamwork (3),
              United We Stand (3)
aggression/S: Angela (1), Audacity (2), Bug (1), Chase Them Down (2), Combat Training (2), Drop Kick (3),
              Godslayer (1), Hall of Heroes (1), Hand Cannon (3), Hulk (1), In-Betweeneer (1), Into the Fray (2),
              Jarnbjorn (1), Looking for Trouble (3), Marvel Boy (1), Sentry (1), Smash The Problem (3),
              Spider-Girl (1), The Power of Aggression (2), Thor Odinson (1), Throg (1), Wasp (1)
aggression/A: Brawn (0), "Bring It!" (3), Clobber (2), Counterattack (2), Hercules (1), Magic Attack (1),
              Martial Prowess (2), Mean Swing (3), Moment of Triumph (3), Plan of Attack (3), Quickstrike (3),
              Press the Advantage (2), Relentless Assault (2), She-Hulk (1), Skilled Strike (2),
              The Best Defense (3), Thor Jane F. (1), Toe to Toe (3), Valkyrie (1)
aggression/B: "As One!" (3), Assault Training (2), Battle Fury (2), Boot Camp (2), Browbeat (3), Brute Force (2),
              Dive Bomb (3), Energy Spear (3), Enraged (3), Follow Through (3), Fusillade (3), Get Over Here! (3),
              Lie in Wait (1), Melee (2), Piercing Strike (2), Surprise Attack (2), Tac Team (2), Uppercut (2),
              "You'll Pay for That!" (3)
justice/S:    Agent Coulson (0), Chance Encounter (3), Clear the Area (3), Concussive Blow (3), Daredevil (1),
              Determination (2), Eros (1), Global Logistics (2), Heroic Intuition (2), Homeland Intervention (2),
              Impede (3), Jessica Jones (1), Living Tribunal (1), Monica Chang (0), Sense of Justice (2),
              Skilled Investigator (2), Spider-Woman (0), The Power of Justice (2), Turn the Tide (3), Wiccan (1),
              Wraith (1)
justice/A:    Beat Cop (3), Field Agent (2), Foiled! (3), Followed (3), For Justice! (3), Jack Flag (1),
              Under Surveillance (3), Lay Down the Law (3), Making an Entrance (3), One Way Of Another (3),
              Quake (0), Sonic Rifle (3), Speed (1), Spider-Man Peter P. (1), Surveillance Team (2),
              "Think Fast!" (3), Venom Flash T. (1), Quasar (1), Zone Of Silence (1)
justice/B:    Agile Flight (3), Brains Over Brawn (3), Counterintelligence (3), Crisis Averted (3),
              Great Responsibility (3), Interrogation Room (2), Justice Served (3), Multitasking (3),
              Pivotal Moment (3), Problem Solvers (3), Running Interference (3), Scare Tactic (3), Spycraft (3),
              Stealth Strike (3), Swift Retribution (3), Vigilante Training (2)
```

### Brief A — The package (one agent)

Everything testable without a browser: the catalogue, the pool, the seeded draws and the shop rules.

- **`src/data/assetPool.ts`.** `PoolEntry { aspect, cardTier, cardId, quantity, printedName }`, the 330 entries, a
  `POOL_PRINTED_TOTALS` table of the 16 header totals and `POOL_COPIES = 645`, and a header comment naming rulebook v2.2
  page 14, the transcription date and the four buckets that were re-read. `PoolAspect` is the five-way union;
  `CardTier` reuses the existing `"C" | "B" | "A" | "S"`.
- **`src/rules/pool.ts`.** `AssetPool` = `{ supplies: Record<bucketKey, number> }`; `bucketKeyOf(entry)`,
  `emptyAssetPool()`, `supplyOf(pool, entry)`, `takeFromBucket(pool, entry)`, `returnToBucket(pool, entry)`,
  `eligibleEntries(tier, aspect)` over the catalogue filtered by `supplyOf > 0`. Take never goes below zero; return
  never above the printed quantity.
- **`src/rules/shop.ts`.** `SHOP_TIERS = ["B", "A", "S"]`, `SHOP_COST = { B: 250, A: 500, S: 1000 }`,
  `restockShop(run)`, `resolveShopChoice(run, tier, aspect)`, `shopViewOf(run)` (a read-only view that never mutates or
  draws). Restock rolls B, A, S in order; a draw over the eligible copies is quantity-weighted and consumes one RNG
  draw; a 6 leaves the space `unresolved` with no offer.
- **`src/rules/rolls.ts`.** `drawRoll(rng, purpose)`, the `Roll { n, purpose, value, result }` record and the log append,
  built on the engine's exported `nextInt`/`RngState` — no new RNG in this package.
- **`src/run/types.ts`.** `EndeavorShared`, `ShopSpace` (with its four-way `state`), `EndeavorRun.shared`; bump
  `ENDEAVOR_RECORD_SCHEMA` to 2 and `ENDEAVOR_MODE_VERSION` to "2".
- **`src/run/suitUp.ts`.** Seed `shared` from the catalogue.
- **Tests.** Catalogue: 330 entries; every bucket's entry count and copy sum equals its printed header; 645 total; every
  `cardId` in `PLAYABLE_CARDS` and a player card; every entry's Aspect equals the card's own; bucket keys unique at
  `(aspect, tier, cardId)`; no quantity outside 0–3; the two `Spider-Man` titles come out as different ids. Pool: take
  decrements one bucket and never below zero; return restores exactly. Shop: three spaces with the three costs; a fixed
  seed gives a known shop; 6 leaves the space unresolved and unresolved spaces cannot be bought; resolution fills from
  that bucket; S→A→B→C, A→B→C and B→C fallbacks; a drained chain leaves `empty` and pays no XP; restock changes no
  supply; the roll log gains one entry per draw with sequence, purpose, value and result; the same run and seed rebuild
  the same shop.

### Brief B — Client integration and the Helicarrier screen (one agent, with the repository's Lit-expert brief)

- **Service.** `EndeavorService.saveRun(run)` → `storage.putIfRevision(run, run)`, returning the storage outcome so a
  conflict is reported and never overwritten. The lifecycle test drives this method, not the raw storage.
- **Screen.** `scenes/endeavor/hub/` grows: `EndeavorHubState` gains the shop view and the two dialog flags; the page
  model gains three space rows (tier, cost, card or state, Aspect chip), the Restock action and both Agents' XP.
- **Events.** `EndeavorHubEvent` gains `restock`, `keep-shop`, `confirm-restock`, `choose-aspect { tier }` and
  `pick-aspect { tier, aspect }`. The screen applies the package rule, saves with the token it loaded, and on a conflict
  reloads and says so.
- **Page.** Three space cards, each offering the card face with its `card-id` so the desktop hover popover opens; an
  `mc-aspect-chip` per space; a Restock button behind `mc-confirm-prompt`; a `mc-dialog` for "Your Choice" with the five
  Aspects. English only; keys under `endeavor.helicarrier.*` in `i18n/en.ts`.
- **Standing screen rules.** Taps via `mc-button`/`onTap` only, never a bare `pointerup`; every control a `data-stop`;
  screenshots at `se`, `pixel`, `tablet-portrait`, `tablet` and `desktop`.
- **Tests.** Page-model and page-element tests for the three states and the ordered stop list; the service round trip;
  the lifecycle test extended to restock, save, reload through a second service over the same `IDBFactory`, and compare
  the shop and roll log.

### Brief C — Review (one agent, with the repository's code-reviewer brief)

Ranked blocker / should-fix / nit, against this plan. Specifically check: `packages/engine` and `packages/content` are
untouched and no new RNG was written; the catalogue numbers match the printed headers; no Aspect is derived where the
bucket supplies it; restock mutates no supply and no XP; the roll log is append-only and the RNG state advances exactly
once per draw; the screen holds no run state outside its scene module; and the fork-divergence list is exactly the
upstream files touched.

### Documentation this ticket changes

- **`spec.md`** — story 13 becomes 330 entries / 645 copies; story 14 adds Aspect to the bucket; the Implementation
  Decisions bullet that says "copy the companion's 322-entry catalog" now says the printed page is the source and the
  companion only a cross-check; a "Rules settled by ticket 03" subsection carries the checksum table and the four
  re-read buckets.
- **`docs/endeavor-glossary.md`** — **done while planning (2026-12-08)**: the `Restock` entry no longer calls Restock
  "Free" (the rulebook prices only Buy, Sell, Learn and R&D), `Asset Pool` now carries the `(Aspect, Card Tier, card id)`
  bucket key and the one-bucket-per-card rule, and `Pool entry` plus the four `Shop space` states are recorded. Nothing
  left to change here.
- **`docs/endeavor-mode-design.md`** — §3.2 stops calling the companion's catalogue a table to port; D8 records 330 and
  645; §5.1 gains the new modules; §5.4 gains `shared`; M1's acceptance line cites the printed checksums.
- **`docs/adr/`** — one new ADR: the Asset Pool is the printed rulebook page, bucketed by Aspect, Card Tier and card
  identity. It is hard to reverse (every later economy rule reads it), surprising without context (it contradicts the
  spec's own "322") and the result of a real trade-off against the companion. The companion's own ADR 0004 already
  records the bucket-key half of this argument.

### Verification

- `pnpm --filter @mc/endeavor test`, `typecheck`, and the touched client tests; `oxlint` and `oxfmt --check` on
  everything touched. The full root suite only on an idle machine (the RAM limit recorded in ticket 01).
- By hand: open a run, see three empty spaces at 250/500/1,000; restock, confirm, and watch three offers appear; roll a
  6 (seed until it happens) and resolve it from the dialog; reload the page and see the same shop and the same XP; check
  that a space whose bucket is drained shows empty rather than paying XP.

### Explicitly not in this ticket

- Buying, selling, R&D, aspect unlocking, clearance, achievements, trade and SHIELD Tech — tickets 04 and 07.
- The post-debrief Restock obligation and any non-manual Restock trigger; recorded here, built with settlement.
- Loot Drops and the Reward Table, which keep the XP-compensation rule this ticket deliberately does not give the shop.
- Any change to `packages/engine` or `packages/content`, or any new random-number generator.

### Seams this ticket leaves for later tickets

- **Ticket 04 (buy).** Buying decrements `shared.assetPool` at the offer's bucket, charges the Agent's XP and appends an
  `OwnedAsset { cardId, cardTier }`; it must also handle the case ticket 03 makes possible — an offered card whose copies
  were bought out by the other Agent before the purchase, because a Restock reserves nothing. Two entries sharing a title
  (`Spider-Man` in Basic A and Justice A) are different cards and different supplies, but they are one _title_ for the
  deck's three-copy limit; the run-level deck validator has to count by title, not by id.
- **Ticket 05 (launch).** An `unresolved` space is legal to leave behind — launching does not require a resolved shop,
  because the rulebook only obliges a reset before the _next mission_.
- **Ticket 07 (settlement).** The post-debrief reset is the place to enforce "must reset after a success, may choose
  after a loss", and to switch Restock away from the manual trigger this ticket ships.

## Comments

### 2026-12-08 — plan settled with the owner

Nine questions were settled in one sitting; the answers are the decisions table above. Before them, the ticket's own
numbers were checked against the rulebook and turned out to be the companion's, not the page's — which is why the plan
changes "322 / 596" to "330 / 645" and why the ticket's first three checkboxes were rewritten.

**Fact-finding done while planning**

- Printed page 14 of the rulebook v2.2 (PDF page 16, which has no text layer) was transcribed bucket by bucket from
  600-DPI renders: 16 buckets, 330 entries, 645 copies, quantities only 0–3. Eleven buckets close exactly on their printed
  header; four read 1–2 copies short and are flagged in the table above for a re-read during implementation.
- The companion's catalogue was diffed against that transcription: 31 entries not on the page, 90 printed cards missing,
  79 quantity disagreements, 55 names duplicated across buckets, 9 buckets above the page's own three-copy rule.
- All 330 printed names were resolved against every card record in `@mc/content` (name, subtitle and hero face names,
  then the printed Aspect to break reprint ties): zero unresolved, zero outside `PLAYABLE_CARDS`, zero Aspect
  disagreements, zero non-player cards. **There is no list of Assets the game is missing** — the answer to the owner's
  question — because every printed Asset already exists as a playable card.
- Bucket key `(tier, cardId)` was proven insufficient rather than assumed: `Spider-Man Peter P.` prints in Basic A and
  Justice A, and resolves to two different card ids once the Aspect picks the printing.

**Recorded in**

- `docs/endeavor-glossary.md` — `Restock` no longer claims to be "Free"; `Asset Pool` carries the
  `(Aspect, Card Tier, card id)` key; new **Pool entry**; `Shop space` names its four states.
- This ticket — the decisions table, the checksum table, the transcription the data file is built from, and the seams
  left for tickets 04, 05 and 07.

**Deliberately not done here**

- The spec, the design document and the new ADR are changed by this ticket's own steps, not during planning, so the
  written plan and the documents it amends stay in one commit.
- Nothing under `packages/` was touched. The catalogue exists only as the transcription above until Brief A commits it as
  `assetPool.ts`, which is why the four flagged buckets are a task rather than a footnote.

### 2026-12-08 - implemented

**The four flagged buckets were the page's arithmetic, not the transcription.** Re-read at 600 DPI, `basic A` lists 34
copies under a 35 header, `basic B` 42 under 43, `protection S` 34 under 36 and `protection A` 41 under 42. Every
quantity there is legible, none exceeds the page's own three-copy rule, and the lists are alphabetically complete; the
other twelve headers close exactly. So the lines are the pool (640 copies) and the page's 645 grand total is kept in
`POOL_PRINTED_COPIES`, with the four deltas named in `assetPool.ts` and pinned by the data test. The plan's assumption
("one misread digit in each") was reasonable and wrong; the ticket's first checkbox now says what is true. One honest
limit, written into the data file: for the twelve conforming buckets the header is a real checksum the test can hold,
but the four exceptions are closed by a single human re-read, because the page is not in the repository to be read a
second time by a machine.

**One correction to the plan's data shape.** The plan wrote `AssetPool = { supplies: Record<bucketKey, number> }`
without saying whether `bucketKey` is the printed header or the card. Implementation proved it has to be the card:
with `(aspect, tier)` keys, a zero-quantity card reads its group's supply and becomes eligible for an offer, and
`offer > 1 copy of Drax is 6x likelier than Groot` cannot be weighted at all (nor can "the other Agent bought the last
copy" be expressed for ticket 04). The bucket is therefore `(aspect, cardTier, cardId)` - which is what the model says
-"one bucket per card" - and the sixteen headers live in `POOL_PRINTED_TOTALS` as checksums. This is recorded in ADR 0001.

**Built**

- `packages/endeavor/src/data/assetPool.ts` - the 330 entries, `POOL_PRINTED_TOTALS`, `POOL_PRINTED_COPIES` (645) and
  `POOL_LISTED_COPIES` (640).
- `rules/pool.ts` (per-card buckets, take/return with their floors and ceilings), `rules/rolls.ts` (the engine's
  seeded PRNG, one advance per draw, the append-only log) and `rules/shop.ts` (`SHOP_TIERS`, `SHOP_COST`,
  `restockShop`, `resolveShopChoice`, `shopViewOf`, the tier chain).
- `run/types.ts` - `EndeavorShared`, `Shop`, `ShopSpace`, `Roll`; schema 1->2 and mode version "1"->"2" (an older run
  is deleted by the client service, never migrated). `run/suitUp.ts` seeds the pool, three unrestocked spaces, the RNG
  at the seed and an empty log.
- Client: `EndeavorService.saveRun` over `putIfRevision` (a conflict is reported, never overwritten), stale-run
  disposal in `loadRun`/`listRuns`, the Helicarrier screen (three spaces with costs, Restock behind a confirmation,
  "Your Choice" as a dialog, both Agents' XP) and 18 `endeavor.helicarrier.*` keys.
- Docs: spec stories 13/14, the Implementation Decisions bullet, "Rules settled by ticket 03", the design doc's
  sections 3.2/5.1/5.4/5.5/5.9/D8/M0/M1, and ADR 0001.

**Verified**

- `@mc/endeavor`: 59 tests green (was 22), including the catalogue checksums, the 330 name/ID resolutions, the pinned
  seed-7 shop roll by roll, the chain fallbacks (and that a fallen offer's bucket is the card's own tier), a 6 waiting
  for the Agent, a single-copy draw that still advances the stream, and a restock that changes no bucket and no XP.
- Client, the touched paths only: 43 tests green (`src/endeavor`, `src/scenes/endeavor`, `src/views/endeavor`); typecheck,
  `oxlint` and `oxfmt` clean. The full client suite was not run (the machine's RAM limit recorded in ticket 01).

**Found in review, fixed**

- **A fallen offer lost its Card Tier.** An S space that fell to an A card recorded only the space tier, so
  `offeredBucketKeyOf` named a pool bucket that does not exist (`…:S:<id>` for a `…:A:<id>` supply): a purchase built
  on it would have deducted nothing and a sale would have credited a phantom bucket. `ShopSpace`'s `offered` variant now
  carries `cardTier`, set from the chain tier, and a test pins that the key names a bucket with copies.
- **Two tests could not fail.** The "opening the Helicarrier draws nothing" test compared the run's RNG object with
  itself; it now snapshots values first. A single-copy draw test pins the "one advance per draw" invariant that the
  engine's `nextInt` would silently break.
- **Should-fixes taken:** the catalogue test now asserts every id resolves to the card its line names (typos and
  abbreviated subtitles excepted); `restockShop` returns the run instead of an unreachable `ok: false` branch; the
  design doc's stale "incompatible, stays readable" line (§5.7) now states the delete rule, and §5.9 gained the
  ticket-01 upstream files it was missing (the blue button kind included).

**Left open, deliberately**

- The by-hand browser pass and the five screen sizes' screenshots. There is no `?screen=` jump for a run-id route and a
  shop needs a run, so the shot script would first have to drive Suit-Up; the owner can run `pnpm screenshots` on an
  idle machine. The Playwright journey stays with the settlement ticket, where the flow is complete.
