# 21: Achievements and Decorations

**What to build:** The printed achievement blocks (p. 13) evaluated from the run record: XP and Loot Drop rewards on completion, and a Mastery Unit per Decoration.

**Blocked by:** 19 (R&D grants), 20 (Clearance grants), whose cards the collection checklist replays.

**Status:** resolved (2026-12-13)

- [x] Transcribe p. 13 exactly: Solo Operations; Assets ("Tools of the Trade", all-of-an-Aspect at 1,000 XP); Encounters Standard/Expert (Agent #1/#2 checklists); Modular Sets; Realities. Each block's Decoration name is transcribed with it.
- [x] Progress is derived from the record, never stored: wins by difficulty band and Drop Zone group from standing settlement events; a modular set complete when an Encounter is won with it in play; firsts (first bought Asset, first Tier-S vendor Asset, first R&D package, first recruit, learning an Aspect) from the history.
- [x] The collection checklist counts distinct card ids **granted after Suit-Up** (buy, loot, R&D, Learn pack, Clearance claim) to either Agent, against the pool entries of that Aspect; starter packages do not count, and selling never uncrosses.
- [x] Most achievements pay **both** Agents simultaneously on completion; Solo Operations pay each Agent on their own completion (two checkboxes per line).
- [x] Rewards land at the completing cause: XP at once, one Mastery Unit per Decoration, Loot Drops queued as unpaid derived drops (FIFO) and resolved in the next Aftermath. Payments are recorded as events, so nothing pays twice.
- [x] Undoing a settlement reverts the achievement rewards that settlement paid; a reward paid by a later hub action stands (its payment event is the record).
- [x] Reality completion (for the Realities block and its Mastery Unit) fires when the last **playable** tier's boxes complete — Tier S in Realities 01–03, Tier B in Reality 04 — at that settlement's commit; completing it records the Unit (and, from ticket 22, the leave-or-Drop choice).
- [x] "Use a Life Model Decoy" goals complete only once ticket 26 exists; until then those lines simply cannot complete.

## Settled decisions

- Progress derived, never stored (owner, 2026-12-13): undo-aware like the influence checkboxes; stored state was rejected because it duplicates derivable truth and a schema bump deletes existing runs.
- Reward timing (owner, 2026-12-13): "awarded upon completion" (p. 13) — XP and Units at the cause, Drops queued to the next Aftermath. The queue is derived (payments minus resolutions), not a stored field.
- Agent #1/#2 checklists (p. 13): each printed line is one shared goal of the run paying both Agents; the attribution only says on whose document it prints. Solo Operations are the printed exception.
- Counting wins (owner, 2026-12-13): by the row's printed difficulty band and DZ group — Standard (R01), Standard II (R01 DZ-6..10 = R02 DZ-1..5, the chart's own equivalence), Expert (R02/R03), Expert II (R03/R04); "Expert II+" is capped at the implemented rows. Repeats count (farming is printed as allowed, p. 8).
- "Complete All" a modular set (owner, 2026-12-13): won with the set in play. Reward-set-only was the other reading; a set not brought on a repeat cannot complete.
- Collection scope (owner, 2026-12-13): post-Suit-Up grants only (starter packages excluded); by either Agent; selling never uncrosses (p. 14's cross-off).
