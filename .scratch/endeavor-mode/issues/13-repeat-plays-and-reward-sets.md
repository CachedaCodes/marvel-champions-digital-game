# 13: Repeat a completed Drop Zone, and let the players choose the paying sets

**What to build:** After a Drop Zone has been won, its next Attempt may bring up to two of the encounter's printed
modular sets instead of all of them, and the launch dialog lets the players choose which sets count for rewards.

**Blocked by:** none.

**Status:** resolved (2026-12-12)

- [x] The first Attempt at a Drop Zone still sends exactly the encounter's printed modular list (unchanged).
- [x] After a win, the next Attempt is a **repeat play**: the dialog offers the encounter's printed sets, the player selects one or two, and the launch sends only those (rulebook v2.2 p. 6: _"After successfully completing the encounter, you may use your choice of modular sets on repeated plays, up to 2 sets max"_).
- [x] A lost Attempt is not a repeat: a Drop Zone that has never been cleared keeps sending the printed list, because the encounter has not been completed.
- [x] The launch dialog marks a completed Drop Zone, so the choice is informed.
- [x] Which sets pay is the players' choice, at most two, defaulting to the two highest tiers; the settlement pays exactly those (`rewardModularSetsOf` stops deciding by tier).
- [x] A refused launch is the package's own sentence: more than two sets, a set outside the printed list, or a first play with a partial list.
- [x] Repeat wins still pay the Drop Zone row; the rulebook allows them and the record already numbers each Attempt.
- [x] Record schema 7 → 8 if the launch detail needs the chosen list to differ from the printed one (decided in the ticket).

## Plan

_Decided with the owner on 2026-12-10, from the rulebook's Modular Sets box (printed p. 6)._

| Question                       | Decision                                                                                                  |
| ------------------------------ | --------------------------------------------------------------------------------------------------------- |
| What makes an Attempt a repeat | A settled **win** at that Reality × Drop Zone. A loss leaves it a first play.                             |
| Which sets a repeat may bring  | Up to two of the encounter's own printed sets; never sets the encounter does not print.                   |
| Which sets pay                 | The player picks, at most two; the dialog defaults to the two highest tiers. The package no longer picks. |
| Farming                        | Allowed. The manual lets a completed Drop Zone be replayed and paid; no guard is invented.                |
| Visibility                     | The map and dialog mark a completed Drop Zone, so the player knows the next Attempt is a repeat.          |

### What landed

- `@mc/endeavor`: `isRepeatPlay(run, reality, dz)` reads `settledEvents`, so only a win that still stands makes a repeat
  (a loss does not, and an undone settlement does not). `launchCheck` lets a repeat send one or two of the encounter's
  printed sets (`too_many_modular_sets` above two, `modular_mismatch` for none or one the encounter does not print),
  while a first play keeps the exact printed list. `rewardModularSetsOf` is documented as the dialog's **default** only,
  and the unused `modularRewardFor` — the one helper that used to re-rank a list by tier — is gone; the settlement
  already pays `attempt.rewardModularSetIds` exactly.
- The Reality map marks a cleared DZ on its tile (**Cleared**) and the launch dialog (**Repeat play**), and a repeat's
  modular heading and hint say that the list is the sets to bring, each paying its own reward. The selection doubles as
  the reward list on a repeat, so a one-set repeat pays that one set. One `selectionRulesOf` (floor, ceiling, locked) is
  shared by the page model and the screen's toggle.
- The map screen's toggle is mode-aware: a first play keeps the rolling window of two paying sets; a repeat brings one or
  two sets and never lets the player leave none.
- **Schema stays 7**: `LaunchDetail` and `EndeavorAttempt` already carry both `modularSetIds` and `rewardModularSetIds`,
  so a repeat whose in-play list differs from the printed one needs no new field. The printed list stays derivable from
  `ENCOUNTER_MODULAR_SETS`, and the record is self-describing either way.
- Tests: the package (`isRepeatPlay` across fresh/win/loss/undo/DZ, one- and two-set repeats, the three refusals, a
  no-modular encounter, and the recorded lists), the map page model (cleared cells, the repeat dialog, first-play vs
  repeat choices) and the map screen (a repeat launch that keeps one set, a first play that still sends all three).

## Comments

- 2026-12-12 (ticket 14): corrected this ticket's schema references from 8/9 to 7/8. The record schema was 7 when these
  changes landed; ticket 14's launch `heroCardIds` is what takes it to 8.
