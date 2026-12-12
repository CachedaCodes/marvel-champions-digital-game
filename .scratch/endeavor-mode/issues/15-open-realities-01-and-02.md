# 15: Open Reality 01 whole, and Reality 02 behind the H.E.R.O. progression

**What to build:** Every Drop Zone of Reality 01 becomes playable, and Reality 02's ten rows become playable once both
Agents have recruited a hero there — which the H.E.R.O. document only allows after Reality 01's Tier S is complete.

**Blocked by:** ticket 14 (seating), which makes a recruited hero usable in its Reality.

**Status:** resolved (2026-12-12)

- [x] Reality 01's DZ-1..10 are playable from Suit-Up, not only DZ-1..3.
- [x] Reality 02's DZ-1..10 are implemented, and its tiles stay locked until both Agents have recruited a hero in Reality 02.
- [x] A closed but implemented Reality says so on its tiles ("Finish Reality 01", screen-reader label); a Reality this build does not implement says "Not in this build".
- [x] `launchCheck` refuses a closed Reality (`reality_locked`) and an unimplemented row (`drop_zone_not_playable`), and accepts an open one.
- [x] The map screen refuses to open a tile for a Reality the run has not opened, even if it is pressed.
- [x] The Deploy rows list the heroes recruited in the open Reality, and a fresh Reality 02 launch seats its own heroes.
- [x] Reality 02's Standard II (DZ-1..5) and Expert (DZ-6..10) rows use the existing difficulty mapping; Heroic stays out of scope.
- [x] The data names the difference explicitly: a row is `implemented` by this build, and whether a run may play it is derived (`realityOpenFor`).
- [x] No record-schema change: playability is derived from the two documents and the row data.

## Plan

| Question                                | Source                                  | Decision                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which rows does this build implement?   | owner decision, 2026-12-12              | Realities 01 and 02, all ten DZs each. Realities 03–06 stay in the data with `implemented: false`. The row field is `implemented`, not `playable`: build support and run progression are different questions.                                                                                                                                             |
| When is a later Reality open?           | Endeavor rulebook v2.2, printed pp. 7–8 | Reality 01 is open from Suit-Up. A later Reality opens once **both** Agents have recruited a hero there ("Once both agents are finished with the current reality, they may now move onto the next reality together", p. 7). The Reality 02 Tier-C recruit is the Reality 01 Tier-S cell's target, so having one implies the previous Reality is finished. |
| Is Reality 01 played in tier order?     | rulebook v2.2, p. 8                     | No: all ten DZs are open. The H.E.R.O. checkboxes, not the map, decide what a completion unlocks.                                                                                                                                                                                                                                                         |
| What does a locked tile say?            | —                                       | "Finish Reality 01" when the Reality is implemented but closed; "Not in this build" when it is not implemented. The label is screen-reader text; the tile is also dimmed and disabled.                                                                                                                                                                    |
| Which difficulties does Reality 02 use? | rulebook v2.2, printed p. 6             | DZ-1..5 Standard II (standard + The Hood's Standard II set), DZ-6..10 Expert. Heroic is out of scope (owner decision, 2026-12-12), so the Heroic rows of later Realities stay unplayable.                                                                                                                                                                 |
| Where is the gate enforced?             | —                                       | `realityOpenFor(run, reality)` in `@mc/endeavor`, read by `launchCheck`, the map page model and the screen's open action, so the tile and the rule cannot disagree.                                                                                                                                                                                       |
| Where is the state kept?                | —                                       | Nothing new: the documents already record the recruits. Record schema stays 8; mode version stays `"3"`.                                                                                                                                                                                                                                                  |

## What landed

- `@mc/endeavor` data: a row is now `implemented` (the build can run it) rather than `playable` (which conflated build
  support with run progression). `IMPLEMENTED_REALITIES` is `[1, 2]`; every other row stays in the data with
  `implemented: false`.
- `realityOpenFor(run, reality)` (next to `playableHeroesOf`): a Reality the build does not implement is never open;
  Reality 01 is open from Suit-Up; a later Reality is open only when both Agents have a hero recruited there. Because the
  Reality 02 Tier-C recruit is the Reality 01 Tier-S cell's target, this is the rulebook's "both agents are finished with
  the current reality".
- `progressOf` skips Realities the build does not implement, so a run that finishes Reality 02 is reported complete
  instead of being sent to a Reality whose tiles cannot be played. The Reality 02 Tier-S recruit still goes into
  Reality 03's Tier C (the rules' next cell); the build simply ends after it.
- `launchCheck` refuses an unimplemented row with `drop_zone_not_implemented` (renamed from `drop_zone_not_playable`,
  which was the conflation the ticket removed) and a closed one with the new `reality_locked`, before the encounter,
  modular and seat checks.
- The map computes each tile with `realityOpenFor`, labels a closed tile "Finish Reality 01" and an unimplemented one
  "Not in this build", and the screen refuses to open a tile the run has not opened. The intro explains the rule.
- Reality 02's Standard II and Expert rows go through the existing `gameDifficultyOf` mapping; a scenario that requires
  no Standard set (The Wrecking Crew's Breakout) keeps none, which is the content's own documented semantics.
- No record-schema change: the gate reads the H.E.R.O. documents the run already stores.
- Tests: the data (20 implemented rows), the package (the gate, the `reality_locked` refusal, an R-02 launch seating the
  R-02 heroes, and an unimplemented Reality never opening), the map page model (R-01 whole, R-02 closed then open, its
  Deploy rows) and the map screen (pressing a closed Reality opens nothing; an opened R-02 launches). Not run, per the
  owner's rule.
