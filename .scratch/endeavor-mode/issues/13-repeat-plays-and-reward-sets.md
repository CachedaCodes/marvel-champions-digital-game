# 13: Repeat a completed Drop Zone, and let the players choose the paying sets

**What to build:** After a Drop Zone has been won, its next Attempt may bring up to two of the encounter's printed
modular sets instead of all of them, and the launch dialog lets the players choose which sets count for rewards.

**Blocked by:** none.

**Status:** open

- [ ] The first Attempt at a Drop Zone still sends exactly the encounter's printed modular list (unchanged).
- [ ] After a win, the next Attempt is a **repeat play**: the dialog offers the encounter's printed sets, the player selects one or two, and the launch sends only those (rulebook v2.2 p. 6: _"After successfully completing the encounter, you may use your choice of modular sets on repeated plays, up to 2 sets max"_).
- [ ] A lost Attempt is not a repeat: the next one still sends the printed list, because the encounter has not been completed.
- [ ] The launch dialog marks a completed Drop Zone, so the choice is informed.
- [ ] Which sets pay is the players' choice, at most two, defaulting to the two highest tiers; the settlement pays exactly those (`rewardModularSetsOf` stops deciding by tier).
- [ ] A refused launch is the package's own sentence: more than two sets, a set outside the printed list, or a first play with a partial list.
- [ ] Repeat wins still pay the Drop Zone row; the rulebook allows them and the record already numbers each Attempt.
- [ ] Record schema 8 → 9 if the launch detail needs the chosen list to differ from the printed one (decided in the ticket).

## Plan

_Decided with the owner on 2026-12-10, from the rulebook's Modular Sets box (printed p. 6)._

| Question                       | Decision                                                                                                  |
| ------------------------------ | --------------------------------------------------------------------------------------------------------- |
| What makes an Attempt a repeat | A settled **win** at that Reality × Drop Zone. A loss leaves it a first play.                             |
| Which sets a repeat may bring  | Up to two of the encounter's own printed sets; never sets the encounter does not print.                   |
| Which sets pay                 | The player picks, at most two; the dialog defaults to the two highest tiers. The package no longer picks. |
| Farming                        | Allowed. The manual lets a completed Drop Zone be replayed and paid; no guard is invented.                |
| Visibility                     | The map and dialog mark a completed Drop Zone, so the player knows the next Attempt is a repeat.          |
