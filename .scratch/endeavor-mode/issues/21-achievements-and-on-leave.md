# 21: Achievements, Decorations and sending a hero On Leave

**What to build:** The printed achievement blocks (p. 13) evaluated from the run record: XP and Loot Drop rewards on
completion, a Mastery Unit per Decoration, and the Realities blocks' choice between a hero sent On Leave and a high
Loot Drop.

**Blocked by:** ticket 19 (R&D grants) and ticket 20 (Clearance grants), whose cards the collection checklist replays.

**Status:** open

- [ ] Transcribe p. 13 exactly: Solo Operations; Assets ("Tools of the Trade", all-of-an-Aspect at 1,000 XP); Encounters Standard/Expert (Agent #1/#2 checklists); Modular Sets; Realities (#01–#03 leave-or-L-6, #04–#05 leave-or-L-7, #06 the end). Each block's Decoration name is transcribed with it.
- [ ] Progress is derived from the record, never stored: wins by difficulty band and Drop Zone group from standing settlement events; a modular set complete when an Encounter is won with it in play; firsts (first bought Asset, first Tier-S vendor Asset, first R&D package, first recruit, learning an Aspect) from the history.
- [ ] The collection checklist counts distinct card ids **granted after Suit-Up** (buy, loot, R&D, Learn pack, Clearance claim) to either Agent, against the pool entries of that Aspect; starter packages do not count, and selling never uncrosses.
- [ ] Most achievements pay **both** Agents simultaneously on completion; Solo Operations pay each Agent on their own completion (two checkboxes per line).
- [ ] Rewards land at the completing cause: XP at once, one Mastery Unit per Decoration, Loot Drops queued as unpaid derived drops (FIFO) and resolved in the next Aftermath. Payments are recorded as events, so nothing pays twice.
- [ ] Undoing a settlement reverts the achievement rewards that settlement paid; a reward paid by a later hub action stands (its payment event is the record).
- [ ] Reality completion (for the Realities block and its Mastery Unit) fires when the last **playable** tier's boxes complete — Tier S in Realities 01–03, Tier B in Reality 04 — at that settlement's commit.
- [ ] The Realities choice is an award in that settlement's draft: the L-6/L-7 Drop, or sending one of the Agent's own recruited (never starting) heroes On Leave — the hero returns to its tier's Influence Deck and its cell empties. With no eligible hero the Drop is forced.
- [ ] "Use a Life Model Decoy" goals complete only once ticket 24 exists; until then those lines simply cannot complete.

## Plan

| Question                     | Source                                | Decision                                                                                                                                                                                                                                                                              |
| ---------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Progress: derived or stored? | owner decision, 2026-12-13            | Derived from the win log and grant history, undo-aware like the influence checkboxes; no schema bump. Stored state was rejected: it duplicates derivable truth and a schema bump deletes existing runs.                                                                               |
| Reward timing and Loot Drops | rulebook p. 13; owner, 2026-12-13     | "Awarded upon completion": XP/units at the cause, Drops queued and resolved at the next Aftermath. The queue itself is derived (payments minus resolutions), not a stored field.                                                                                                      |
| Agent #1/#2 checklists       | rulebook p. 13                        | Each printed line is one shared goal of the run paying both Agents (the overview's rule); the checklist attribution only says on whose document it prints. Solo Operations are the printed exception.                                                                                 |
| Counting wins                | rulebook p. 13 + rewards chart p. 6   | By the row's printed difficulty band and DZ group: Standard (R01), Standard II (R01 DZ-6..10 = R02 DZ-1..5, the chart's own equivalence), Expert (R02/R03), Expert II (R03/R04). "Expert II+" is capped at the implemented rows. Repeats count (farming is printed as allowed, p. 8). |
| "Complete All" a modular set | owner decision, 2026-12-13            | Won with the set in play. Reward-set-only was the other reading; a set not brought on a repeat cannot complete.                                                                                                                                                                       |
| Collection checklist scope   | owner decision, 2026-12-13            | Post-Suit-Up grants only (starter packages excluded); by either Agent; selling never uncrosses (p. 14's cross-off).                                                                                                                                                                   |
| On Leave semantics           | rulebook pp. 8, 13; owner, 2026-12-13 | The manual prints the ability and its deck return but not the cell consequence; the emptied cell is our rule, and `progressOf` then asks that recruit again. Starting heroes are excluded: their cell has no refill path.                                                             |
| Where is the state kept?     | —                                     | Nothing stored beyond history events; schema stays 8.                                                                                                                                                                                                                                 |

## What landed

(Filled when the ticket is resolved.)
