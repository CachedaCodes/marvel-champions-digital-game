# 16: Open Reality 03 whole, and Reality 04's Standard and Expert II rows

**What to build:** Every Drop Zone of Reality 03 becomes playable (Expert DZ-1..5, Expert II DZ-6..10), and Reality 04's
five Expert II rows (DZ-1..5) become playable with it. Reality 04's five Heroic I rows and the whole of Realities 05–06
stay unimplemented, so the build then covers every printed Standard, Standard II, Expert and Expert II row of the
campaign.

**Blocked by:** ticket 15 (the open-Reality gate), which this extends to a Reality the build implements only in part.

**Status:** resolved (2026-12-12)

- [x] Reality 03's DZ-1..10 are implemented, and its tiles stay locked until both Agents have recruited a hero in Reality 03.
- [x] Reality 04's DZ-1..5 are implemented; its DZ-6..10 are not, and say why on the tile.
- [x] The data can express a partially implemented Reality: `IMPLEMENTED_DZS` per Reality, with `IMPLEMENTED_REALITIES` derived from it.
- [x] A tier of the H.E.R.O. document is playable only when all three of its printed slots are fillable by an implemented DZ; `progressOf` never asks for a tier or a recruit the build cannot play.
- [x] A run that finishes Reality 04 Tier B is reported complete instead of being sent to Reality 04's Heroic rows.
- [x] A Heroic, unimplemented row reads "Heroic — not in this build"; any other unimplemented row keeps "Not in this build".
- [x] `launchCheck` refuses Reality 04 DZ-6 (`drop_zone_not_implemented`) and accepts Reality 03 DZ-6 / Reality 04 DZ-5 once open.
- [x] The map screen refuses to open an unimplemented row inside an open Reality (Reality 04 DZ-6) even if it is pressed.
- [x] No record-schema change: playability is still derived from the row data and the two documents.

## Plan

| Question                                      | Source                           | Decision                                                                                                                                                                                                                                                                                           |
| --------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which rows does the build implement now?      | owner decision, 2026-12-12       | Realities 01–03 whole, plus Reality 04 DZ-1..5. Those are exactly the campaign's Standard, Standard II, Expert and Expert II rows. Reality 04 DZ-6..10, Reality 05 and Reality 06 print only Heroic I–III, which stay out of scope (design §10), so every remaining row is unimplemented.          |
| How does a partially implemented Reality fit? | —                                | The table is `IMPLEMENTED_DZS: Record<RealityNumber, DropZoneNumber[]>`; `IMPLEMENTED_REALITIES` is derived (the Realities with at least one row). `IMPLEMENTED_REALITIES` alone could not express Reality 04's five playable and five Heroic rows.                                                |
| When is an influence tier playable?           | rulebook v2.2, printed pp. 9A–9B | When all three of its printed slots can be filled by an implemented DZ. Tier B's middle slot is `DZ 4/5` and Tier S's is `DZ 9/10`, so a slot counts when either printed DZ is implemented. A tier that fails this has rows the run could never play, so `progressOf` skips it.                    |
| What happens after Reality 04 Tier B?         | —                                | Reality 04 Tier C completes into Tier B (playable), Tier B completes into Tier A (Heroic-only): `progressOf` does not ask for that recruit and reports the run complete at Reality 04 Tier B. The build ends there; the documents keep the printed next cell for a later ticket that opens Heroic. |
| What does a Heroic, unimplemented tile say?   | —                                | "Heroic — not in this build", so the end of the content explains itself; any other unimplemented row keeps "Not in this build". The label is visible text inside the tile; the tile is also dimmed and disabled, and pressing it opens nothing.                                                    |
| Which difficulties does Reality 03 use?       | rulebook v2.2, printed p. 6      | DZ-1..5 Expert, DZ-6..10 Expert II (standard II + expert II difficulty sets), through the existing `gameDifficultyOf` mapping. Reality 04 DZ-1..5 are Expert II as well.                                                                                                                           |
| Where is the gate enforced?                   | —                                | Unchanged: `realityOpenFor(run, reality)` in `@mc/endeavor`, read by `launchCheck`, the map page model and the screen's open action. The screen and the page model also read the row's `implemented` flag, because an open Reality no longer implies every row in it is playable.                  |
| Where is the state kept?                      | —                                | Nothing new: the documents already record the recruits. Record schema stays 8; mode version stays `"3"`.                                                                                                                                                                                           |

## What landed

- `@mc/endeavor` data: `IMPLEMENTED_DZS` is now the table (Realities 01–03 with all ten rows, Reality 04 with DZ-1..5,
  Realities 05–06 empty), and `IMPLEMENTED_REALITIES` is derived from it. `isImplementedDropZone` reads the table;
  `isImplementedTier(reality, tier)` is true only when all three printed slots of that cell can be filled by an implemented
  row (Tier B's `DZ 4/5` and Tier S's `DZ 9/10` slots accept either printed DZ). `isHeroicDifficulty` names the variants
  the build leaves out.
- `progressOf` now skips unimplemented tiers as well as unimplemented Realities, and checks that a completed cell's target
  is playable before asking for its recruit. A run that finishes Reality 04 Tier B is reported complete at that cell:
  Tier A prints only Heroic rows, so there is nowhere to recruit and nothing left to play.
- `launchCheck` needed no new gate: `row.implemented` already refuses Reality 04 DZ-6..10 with
  `drop_zone_not_implemented`, and `realityOpenFor` still opens Reality 04 once both Agents have a hero in its Tier C.
  `dropZonePlayableFor(run, reality, dz)` states the composite rule once, for the tile and the screen; `launchCheck` keeps
  the two checks apart only so its refusal says which of the two failed.
- The map tile is playable only when the row is implemented **and** its Reality is open, because an open Reality can now
  hold rows the build does not run. A Heroic, unimplemented tile reads "Heroic — not in this build"; any other
  unimplemented row keeps "Not in this build". The screen's open action and the dialog check the row's `implemented` flag
  too, so a stale `openDz` cannot draw a dialog for a row that cannot be played, and a "Cleared" label is only drawn on a
  playable tile.
- The H.E.R.O. page no longer promises a next cell the build cannot run: Reality 04's Tier B and S cells read "Next cell
  not in this build" instead of naming the Heroic Tier A or Reality 05's Tier C.
- The win that fills Reality 04 Tier B's last box still marks it, but earns no award: the reveal would target Tier A, whose
  rows the build does not run, so no hero is drawn (or Loot paid) into a cell no run can recruit into. Without this the
  settlement could be refused at the final win if Tier A's influence deck happened to be empty.
- Reality 03's Expert rows (DZ-1..5) and Expert II rows (DZ-6..10) and Reality 04's Expert II rows go through the existing
  `gameDifficultyOf` mapping, with the Standard II and Expert II difficulty sets in the plan.
- No record-schema change: the gate reads the row data and the H.E.R.O. documents the run already stores.
- Tests: the data (35 implemented rows, no Heroic row among them, per-tier playability), the package (an R-03 Expert II
  launch carrying both difficulty sets, an R-04 Expert II launch, the DZ-6 refusal, the award-less win at R-04 Tier B, and
  `progressOf` ending at R-04 Tier B without asking for a Heroic recruit), the map page model (R-03 whole, R-04's five
  playable and five Heroic rows, the labels), the H.E.R.O. page (no next cell promised past Reality 04 Tier B) and the map
  screen (an unimplemented row inside an open Reality opens nothing). Not run, per the owner's rule.
