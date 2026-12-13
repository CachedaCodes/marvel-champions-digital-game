# 23: Trade Assets, XP and learned Aspects between Agents

**What to build:** The printed free trade (p. 10) on the Helicarrier: Inventory Assets and XP move between the Agents in
single confirmed movements, and learned Aspects can be swapped whole.

**Blocked by:** none (last by §6 order only).

**Status:** open

- [ ] Available exactly when the other Helicarrier actions are (between Encounters; never behind a pending Settlement draft, an owed debrief or the delete question).
- [ ] Any Inventory (General) Asset may move to the other Agent in one confirmed movement; decked Assets move only after being unequipped on the deck screen. Uneven trades and outright gifts are allowed.
- [ ] XP moves in a chosen amount within the giver's balance; an Agent's XP never goes negative.
- [ ] Swap Aspects exchanges each Agent's **learned** Aspects (unlocked beyond basic and their starting Aspect); `startingAspect` never moves.
- [ ] A Swap Aspects is refused before confirming if either Agent's current deck would become illegal under the Aspect rules (validated with the package's own deck checks).
- [ ] Every movement is a run event (for the run log); trades are not grants, so the Assets checklist (ticket 21) is unaffected.
- [ ] No netcode and no second device: both Agents live on this one, per design decision D4.

## Plan

| Question                 | Source                                    | Decision                                                                                                                                                                                                                                                                                                          |
| ------------------------ | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trade rules              | rulebook v2.2, printed p. 10              | "Agents may trade both assets and XP freely. It is not required to be an even trade." No limit, cost or evenness is printed. Settles design §10 question 3: a simple screen on this device, no netcode.                                                                                                           |
| Which Assets move?       | owner decision, 2026-12-13                | Inventory only. The printed text restricts nothing, but moving a decked Asset mid-build can strand an illegal deck; unequip-first is the existing flow and keeps every intermediate state legal.                                                                                                                  |
| Granularity              | owner decision, 2026-12-13                | One movement per confirmation (no atomic cart): gifts are legal, so no simultaneity needs protecting.                                                                                                                                                                                                             |
| "Swap Aspects"           | rulebook p. 10 display; owner, 2026-12-13 | The display summary prints "Trade Assets & Swap Aspects: Free action" and the body never defines it. The owner's reading: swapping **learned** Aspects only. Swapping full unlock sets was rejected for this ticket: it makes a titular Aspect portable, which the deck-by-starting-Aspect builds never intended. |
| Legality validation      | owner decision, 2026-12-13                | Mandatory and prior: an unvalidated swap can strand a deck illegal at the next launch ("deck_illegal"), possibly with no XP to relearn. The package's own validation judges, like Buy's refusal does.                                                                                                             |
| Where is the state kept? | —                                         | Nothing new: ownership and balances already exist; movements are history events. Schema stays 8.                                                                                                                                                                                                                  |

## What landed

(Filled when the ticket is resolved.)
