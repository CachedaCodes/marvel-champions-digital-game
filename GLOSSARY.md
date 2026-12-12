# Marvel Champions: Digital Edition

A digital implementation of the Marvel Champions LCG. Game state lives in a headless rules engine; the client only
draws it. The terms below are the campaign mode's, because that is where the domain language is still moving.

## Endeavor: the run

**Run**:
One campaign in progress for a fixed pair of **Agents**, from **Suit-Up** until it is deleted.
_Avoid_: campaign, save, game

**Agent**:
One of the two players of a **Run**, owning an identity, a deck, XP and **Owned Assets**.
_Avoid_: player (a player is a seat at the table)

**Suit-Up**:
The creation step that picks each **Agent**'s Tier-C hero and starting Aspect and deals their **Starter package**.

**Reality**:
One world of the campaign, with ten **Drop Zones**; Reality 01 is the native one.
_Avoid_: act, chapter, world

**Drop Zone (DZ)**:
A numbered slot in a **Reality** naming its encounters, difficulty, XP award and Loot Tiers.
_Avoid_: node, level

**Implemented Reality**:
A **Reality** this build can run, whole or in part. Realities 01–03 are implemented whole and Reality 04 through **Drop
Zone** 5; the rows left out print the Heroic variants, which are out of scope, so they are never open.

**Open Reality**:
A **Reality** whose **Drop Zones** the **Run** may play. Reality 01 is open from **Suit-Up**; a later Reality opens once
both **Agents** have recruited a hero there (printed p. 7). A Reality the build does not implement is never open.
_Avoid_: unlocked, available

**Heroic (variant)**:
The rulebook's escalating difficulty rows (Heroic I–III). Out of scope in this build, so those rows are unimplemented and
never open.
_Avoid_: hard mode

**Encounter**:
One play of a **Drop Zone**'s scenario by both **Agents**, from launch to the **Settlement**.
_Avoid_: mission, game; a **Scenario** is the box's villain package the Encounter is built from

**Attempt**:
A numbered launch of an **Encounter**; a loss makes the next one a new Attempt of the same **Drop Zone**.

**Repeat play**:
An **Attempt** at a **Drop Zone** already completed; it brings one or two of the encounter's printed modular sets, and
each set brought pays its own reward.

**Deploy**:
The launch dialog's step where each Agent names the hero commanding the **Encounter**, among those it recruited in that
Drop Zone's Reality. The named hero becomes the Agent's identity for the launch.

**Seated hero**:
The hero an Agent commands in an **Encounter**: its identity set, plus the Agent's own starter package and the Assets in
the deck, form the deck that is played.

**Settlement**:
What an **Encounter** pays both **Agents**, resolved and committed once in the **Aftermath**.

**Aftermath**:
The step after an **Encounter** where its **Settlement** is resolved and committed.

**Debrief**:
The window between **Encounters**, when the Helicarrier's actions are taken.
_Avoid_: using it for the restock obligation

**Restock obligation**:
The shop reset a **Settlement** leaves owed: mandatory after a win, the Agents' choice after a loss.
_Avoid_: debrief (the code's current name for it)

## Endeavor: assets and the economy

**Supply (Asset Pool)**:
The shared, finite collection of Assets printed on the pool page; every copy belongs to a **Bucket**.
_Avoid_: pool alone, stock, market

**Bucket**:
One card of the **Supply** at one Aspect and Card Tier, carrying its own quantity.
_Avoid_: entry, slot

**Owned Asset**:
A card an **Agent** holds, identified by its card, Card Tier and where it came from.
_Avoid_: card, item

**Starter package**:
The fixed 25-card deal **Suit-Up** gives each **Agent**; its copies never come from the **Supply**.
_Avoid_: starter deck (the hero's own deck is a different thing)

**Inventory (General Assets)**:
An **Agent**'s **Owned Assets** that are not in the deck.
_Avoid_: collection, bag, assets

**Shop space**:
One of the Helicarrier's three offers, at Tier B, A or S.

**Loot Drop**:
One reward draw: a D6 against the Reward Table for a **Loot Tier**.
_Avoid_: drop, reward

**Reward set**:
A modular set whose row pays XP and a **Loot Drop**; at most two per **Encounter**, chosen by the players.
_Avoid_: counted set

**Sell**:
Returns a pool-origin **Owned Asset** to its **Bucket** for 50 XP (Basic) or 100 XP (any other Aspect). A
**Starter package** copy is never sellable.

**Learn an Aspect**:
Buys one **Agent** a second Aspect (Justice or Leadership) for 2,500 XP and pulls its 8 Tier-B, 5 Tier-A and 2
Tier-S pack from the **Supply** into their **Inventory**.

**R&D**:
A 750 XP blind bundle of one Aspect: a D6 gives 3 Tier-B, or 1 Tier-B and 1 Tier-A, or 1 Tier-S.

**Trade**:
Freely moves **Owned Assets** and XP between the two **Agents**, unevenly if they like.

**Shawarma**:
The reward card with a finite run-wide supply of ten; an exhausted supply pays compensation instead.

## Endeavor: progression

**H.E.R.O. document**:
The per-**Agent** record of recruits, marked checkboxes and unlocked tiers across **Realities**.

**Influence checkbox**:
One of three marks per Hero Tier in a **Reality**, earned by completing a **Drop Zone** that matches it.

**Influence Deck**:
The heroes not yet revealed, one deck per Hero Tier.

**Candidate**:
A hero revealed from the **Influence Deck**, waiting to be recruited or returned.

**Recruit**:
Writes a **Candidate** into the next Hero Tier of the same **Reality**.

**Hero Lock**:
A recruited hero belongs to the **Reality** that recruited them.

**Mastery Unit**:
Capacity, not currency: the total cost of an **Agent**'s equipped Mastery cards may not exceed their units.

**Clearance track**:
One of four columns of the shared 10-rank Clearance document; ranks are claimed one at a time with XP, and the
two **Agents** must claim different columns.
_Avoid_: clearance level (there is no single level)

**Life Model Decoy (LMD)**:
The Clearance rank-5 reward: once per **Encounter**, +5 HP to a hero or −5 threat on a scheme, +7/−7 when advanced.

**SHIELD Tech**:
A temporary card an **Agent** takes after a loss and returns after a win, on its Enhanced face after a second
consecutive loss.

## Endeavor: records

**Run event**:
One line of the run's history, carrying its Agent, its result and its detail; settlements can be undone from it.

**Roll log**:
Every die the **Run** has drawn, in order, with its purpose and its result.

**Run log**:
The read-only screen that shows a **Run**'s events newest first, then its **Roll log** in draw order.
