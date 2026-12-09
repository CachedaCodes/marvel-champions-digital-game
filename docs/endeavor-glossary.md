# Endeavor mode — glossary

Canonical vocabulary for the Endeavor mode, as built in this fork. Terms here are the ones the mode's
rulebook defines; where a term is ours rather than the rulebook's, it says so.

The base game's own vocabulary (villain phase, side scheme, Toughness, the campaign log of a box campaign)
is **not** repeated here — it lives in `CLAUDE.md`, `AGENTS.md` and `docs/project/architecture.md`. This
glossary is the bounded-context language for the meta-campaign layer only, and it is the only place those
terms are defined.

---

## The campaign

**Endeavor campaign** — A persistent meta-campaign across many games, holding exactly two Agents, a shared
Asset Pool, a shop and a map of Realities. Created only after both Agents complete Suit-Up.
_Avoid_: run (that is one stored campaign record, and the word is fine in code), "campaign" alone — in this
repo "campaign" unqualified means an official box campaign.

**Run** — One stored Endeavor campaign: its state, its roll log, its history. A player may hold several.

**Agent** — One of the two player profiles in a run. Owns its XP, its deck, its General Assets, its unlocked
Aspects, its clearance ranks and its H.E.R.O. document. Agents share the Asset Pool, shop, influence and
Candidates. _Not_ "player": the player is the human at the device, and one player may pilot both Agents.

**Suit-Up** — The setup sequence that creates a run: clearance deck, influence decks, Mastery cards, SHIELD
Tech, Shawarma, starter packages, Asset Pool, then the choice of two Tier-C heroes and one starting Aspect
each (Aggression and Protection, one each, no duplicates).

**Starting deck** — The deck Suit-Up deals an Agent: its hero's signature cards (15, or 16 for Valkyrie) plus
the 25-card starter package of its Aspect, so 40 — and 41 for Valkyrie, because the identity set is mandatory
and is never cut to reach 40. It is then an ordinary Marvel Champions deck, held to 40–50 counted cards.

**Encounter** — A single game of Marvel Champions: one villain from a Drop Zone's list, the modular sets
added to it, and a difficulty. Winning it completes the Drop Zone.

**Attempt** — One try at an Encounter, with its own seed. A Drop Zone may be attempted repeatedly; each
attempt is settled separately. The run stores the attempt it is waiting on (`activeAttempt`), whose node id
(`R-01/DZ-2/1`) is what a finished game carries back.

**Void Encounter** — An Attempt that ended without a result: a concession, or a game the players left. It is
released with no XP, no Loot, no **SHIELD Tech**, and marks no Drop Zone; it is recorded so the run's history
names every Attempt. Not a loss: it neither pays the **Loss row** nor advances the consecutive-loss count.
_Avoid_: abandoned, cancelled, forfeit.

**Reward set** — Among the modular sets an Encounter brings, the (up to) two whose M tiers pay Endeavor
rewards. They default to the two highest tiers; where an Encounter brings three the player chooses another pair.
Every printed set is still in the game: the reward set decides pay, never play.

---

## Space

**Reality** — One of the six parallel universes the campaign crosses, in order: R-01 (Earth-616), R-02
(Earth-1610), R-03 (Earth-8311), R-04 (Earth-982), R-05 (Earth-1815), R-06 (Earth-4321). Progress is tracked
per Reality; a recruited hero is locked to one.

**Drop Zone (DZ)** — One of the ten numbered mission slots in a Reality (DZ-1 … DZ-10). A Drop Zone is a
list of Encounters plus a difficulty plus a reward row. _Not_ a mission, a level or a scenario: it is a
place on the map, and it may be cleared more than once.
_Avoid_: "mission" (used loosely in the mode's prose, but it names the same thing as an Encounter).

**Loss row** — What a lost Encounter pays both Agents, by the Encounter's difficulty: Standard I 150 XP/L-2,
Standard II 200/L-3, Expert I 250/L-4, Expert II and every Heroic 300/L-5. It is additional to the **SHIELD
Tech** card, and a loss completes no Drop Zone.
_Avoid_: defeat compensation, consolation.

**Reward row** — The XP and three Loot Tiers a Drop Zone pays when cleared. DZ-6/1 … DZ-10/5 are
equivalence notations between adjacent Realities (the same villains and the same rewards), **not** hybrid
Drop Zones; DZ-4/5 and DZ-9/10 are flexible _influence requirements_, not extra Drop Zones.

**H.E.R.O. document** — The per-Agent record of the Reality × Hero-Tier matrix: which influence slots are
marked, which heroes were recruited into which cell, which Encounters and modular sets are cleared.

---

## Heroes

**Hero Tier** — C, B, A or S. The tier a hero is recruited at and the tier of Drop Zone they play. Assigned
by the rulebook for its 31 heroes and by a documented house rule for later ones (see the design doc, D7).
_Distinct from Card Tier and Loot Tier; never "tier" alone._

**Influence Deck** — The pool of hero identities available to be revealed, grouped by Hero Tier. Drawing
from it reveals a hero; recruiting one consumes it permanently. Agents share it.

**Influence Card** — A hero identity revealed from the Influence Deck. Revealed but unrecruited heroes live
in the Candidate Pool.

**Influence Slot** - One of the three marks per Hero Tier cell of the H.E.R.O. document. Clearing a Drop
Zone of that tier marks one; marking all three unlocks a Recruit in that cell.

**Shared influence slot** - The printed middle slot of Tier B (`DZ 4/5`) and Tier S (`DZ 9/10`), which
either Drop Zone may fill once its own slot is marked. It is one slot that accepts two numbers, never a hybrid
Drop Zone.

**Influence award** - The choice one filled slot earns: reveal a hero of the next Hero Tier, or take that
tier's printed Loot Drop (L-2…L-5) once a hero of that tier has already been collected. It is answered in the
Aftermath before the settlement commits.

**Candidate Pool** — Revealed but unrecruited Influence Cards, shared across Realities, tiers and Agents.
Recruiting takes one; the rest return to the Influence Deck.

**Recruit** — Writing a hero permanently into a cell of the matrix. Unlocked when a cell's three slots are
marked; the hero is locked to that Reality.

**Hero Lock** — A recruited hero may only be played inside the Reality it was recruited into.

**On Leave** — A Reality-completion reward that returns a recruited hero to the Influence Deck so it can be
recruited again in a later Reality, taken instead of a high Loot Drop.

**Influence Deck Reset** — The fallback when a tier's Influence Deck is exhausted: all heroes of that tier
are shuffled back in.

---

## Cards and economy

**Asset** — A campaign card a player owns: dealt with the starter package at **Suit-Up**, bought in the shop,
won from a Loot Drop, or granted by clearance. Distinct from Marvel Champions' card-type vocabulary — an Asset
is an _ownership_ relationship over a player card, not a card type.

**Package card** — A card an Agent is dealt with its Aspect's starter package at **Suit-Up**. It is an ordinary
**Asset** from then on, but it never came out of the **Asset Pool**: the pool keeps its printed quantities, so an
Agent may own a copy of a title the pool also holds. A package card that leaves the deck stays in **General
Assets** and is never returned to the pool, because returning it would inflate a supply it was never part of.
_Avoid_: starter card, free card, basic card.

**Asset Pool** — The campaign's unowned Assets, bucketed by (Aspect, Card Tier, card id). The rulebook gives each
card one bucket, so the same card in two buckets is two different supplies. Buying, R&D and rewards take an Asset
out of its bucket; selling puts it back. Agents share one pool.
_Avoid_: stash, shared inventory.

**Pool entry** — One line of the rulebook's Asset Pool: a card, its Aspect, its Card Tier and how many copies the
pool starts with. The pool's whole supply is the sum of its entries.

**General Assets** — The Assets one Agent owns that are not currently in that Agent's deck.

**Card Tier** — C, B, A or S: the rarity band an Asset sits in, which fixes its shop price and its bucket.
_Distinct from Loot Tier (how good a drop is) and Hero Tier (which heroes can be recruited where)._

**Shop space** — One of the Helicarrier's three offer slots: one Tier-B, one Tier-A, one Tier-S. A space is
_unrestocked_, _unresolved_ (rolled a 6, waiting for the Agent's choice), _offered_ (it holds an Asset),
_sold_ (its Asset was bought) or _empty_ (an Aspect was decided but the pool had no copy to offer). A bought
space stays _sold_ until the next **Restock**.

**Tier fallback** — What an offer does when the bucket its Aspect Roll names has no copies left: it draws from the
same Aspect one Card Tier down (S→A→B→C, A→B→C, B→C). A fully drained chain leaves the space _empty_ and pays nothing:
XP Compensation belongs to Loot Drops, and paying it here would mint XP from a free action.

**Restock** — Refilling the three shop spaces. Carries no XP cost (the rulebook prices only Buy, Sell, Learn and
R&D); one D6 per space decides the offered Aspect; a 6 leaves the space to the Agent's choice.

**Debrief** — The step between Encounters, just before the next mission, where the Helicarrier's shop is reset:
after a won Encounter the **Restock** is owed, after a lost one the Agents choose whether to reset it. It is
not the **Aftermath**, which is the settlement screen a finished Encounter opens.
_Avoid_: reset, downtime, "post-game".

**Aspect Roll** — The D6 that decides an offered Asset's Aspect: 1 Basic, 2 Protection, 3 Leadership,
4 Aggression, 5 Justice, 6 the Agent's choice.

**Loot Drop** — A rolled reward: a D6 against the Reward Table for its Loot Tier, then an Aspect Roll, then
the Agent picks a card of that Card Tier and Aspect from the pool. A rolled "nothing" is a real result and pays
nothing. When the bucket is empty the drop falls one Card Tier down at the same Aspect; when the whole chain is
empty it pays **XP Compensation** instead. A drop is never declined: the only choices are the rolled 6's Aspect and
which card to take.
_Avoid_: loot box, chest, "botín".

**Loot Tier** — L-1 … L-8: how good a drop is. Chosen by what granted it (a Drop Zone row, a modular set
tier, a minion's health, a loss).

**Reward Table** — The 6 × 8 matrix (D6 against Loot Tier) that turns a Loot Tier into a Reward Type.

**Reward Type** — `nothing`, a Tier-C Basic card, a Tier B/A/S roll, or Shawarma.

**Pending Drop** — A Loot Drop granted by an event but not yet resolved; the Agent holds it until it is. The Aftermath
resolves its own drops before the run moves on, so no drop is left behind there.
_Avoid_: unrolled drop, owed loot.

**XP Compensation** — The fallback when the rewarded tier and every tier below it is empty: 100 XP, or 50 XP
if the reward was a Tier-C Basic card.

**Shawarma** — A special reward card, of which the campaign has a finite supply; once exhausted, a Shawarma
result pays XP Compensation instead.

**Mastery Unit** — Capacity, not currency: the total unit cost of an Agent's equipped Mastery cards may not
exceed the Agent's Mastery Units. Earned for a completed Reality, a completed achievement block, or a
clearance track reaching rank 09 or 10.

**Mastery Card** — A card from Galaxy's Most Wanted's Market, equipped by spending Mastery Units and freely
swapped between Encounters.

**SHIELD Tech** — Campaign cards taken after losing an Encounter and returned after winning one: temporary in
the campaign's sense, but `permanent` in game terms, so they never count toward the deck's 40–50 range. A
shared display holds all eight; each Agent may take one into their deck for the next Encounter, a second
consecutive loss may upgrade it to its Enhanced side or swap it for another from the display, and no deck ever
holds more than one.

**Tech display** — The Helicarrier's shared row of the eight **SHIELD Tech** cards. It is never consumed: a
card is either in the display or in one Agent's deck, and the two Agents can never hold the same one, so it is
tracked by what each Agent holds rather than by a stored list. Taking one is a loss-time choice, not a
purchase, so it carries no XP cost.
_Avoid_: tech shop, tech slot, tech market.

**Enhanced Tech** — The other face of a **SHIELD Tech** card, reached by flipping it after a second
consecutive loss, or by taking another card from the display instead. It is the same card, not a second one,
and the eight-card display therefore never grows.
_Avoid_: upgraded card, tier-2 tech.

**Clearance Level** — A per-Agent, per-Aspect track of ten ranks bought with XP, each rank granting a card
and the top ranks granting a Mastery Unit.

**Achievement** — A block of goals paying XP, Loot or a Mastery Unit when completed.

---

## The record

**Run log** — The ordered history of a run: every settled Encounter, every purchase, every roll, each with
its cause. It is the run's audit trail and what makes a settlement inspectable. Two records compose it: the
**Roll** log for draws, and the **Run event** log for what was decided.

**Run event** — One thing that happened to a run and changed it: a purchase, an Asset entering or leaving a deck, an
Encounter being launched, a finished Encounter being settled, or a settlement being undone. It carries its sequence,
when it happened, which Agent (`"shared"` for a launch or a settlement) and what changed.
_Avoid_: action, command, transaction.

**Roll** — One draw from the run's seeded RNG, recorded with its purpose and result. A run's rolls are
replayable; a roll is never re-made silently.

**Settlement line** — One awarded line after an Encounter (a Drop Zone row, a minion's drop, a side scheme's
XP, a loss compensation), carrying the source that produced it. The provenance screen shows these; nothing
is awarded without one.

**Settlement draft** — What a finished Encounter has earned, worked out but not yet applied: the Drop Zone row, one
line per Loot Drop with its rolls, and the picks made so far. The run holds it, so it survives a reload; nothing is
awarded while it exists.
_Avoid_: pending settlement, uncommitted rewards.

**Settlement** — Applying a **Settlement draft** to the run: both Agents' XP, the Assets won, the copies taken out of
the Asset Pool, the Shawarma supply and one **Run event**. It happens once, and only a draft whose every line is
resolved can be applied. The latest one can be undone as a whole from the run's log: the **Run event** names the
settlement and every stored effect is reversed, while the **Roll** log keeps its draws.
_Avoid_: claim, finalize.

**Aftermath** — The screen after an Endeavor Encounter, where the **Settlement draft** is shown with its
**Settlement lines** and resolved. Leaving it settles the run. It is not the box campaigns' Aftermath scene, which
belongs to their own story.
_Avoid_: debrief (that is the step before the next Encounter, not this screen), results screen.
