# 18: Influence Deck Reset when a tier runs out of heroes

**What to build:** The fallback the rulebook promises when the Agents run out of heroes to reveal: rebuild the empty
tier's Influence Deck mid-settlement, so a victory is never refused settlement for want of a reveal.

**Blocked by:** None (can start immediately).

**Status:** resolved (2026-12-13)

- [x] When a reveal is drawn and that tier's Influence Deck is empty, the deck is rebuilt from every hero of the tier who is neither recruited (in either document) nor a starting hero — including unrecruited Candidates of that tier, who leave the pool back into the deck.
- [x] The rebuild is shuffled from the run's own RNG stream and recorded in the roll log with its purpose and the rebuilt size.
- [x] The influence award offers `reveal` when the deck is non-empty **or** rebuildable heroes exist, so exhaustion by the first Agent's reveal resets for the second instead of failing the draw.
- [x] When nothing can be rebuilt and no Candidate of the tier exists, the winning box still marks but earns no award, never a refused settlement.
- [x] Recruited and starting heroes never return through a reset; Candidates of other tiers are untouched.
- [x] No record-schema change.

## Settled decisions

- The rulebook prints no named per-tier reset ("shuffle all heroes together", p. 8; "shuffle the influence decks and start fresh", p. 15 FAQ). The per-tier scope is the owner's reading (2026-12-13), keeping tiers pure.
- Candidates of the tier return to the deck on rebuild ("start fresh"); the never-revealed-only rebuild was rejected because it can be vacuous while heroes sit collected.
- The trigger is at draw time inside the settlement draft, not at award computation, covering mid-settlement exhaustion.
- Fallback chain when nothing is rebuildable: Loot only if a Candidate of the tier exists (the existing rule), else no award.

## What landed

- Per-tier rebuild at draw time inside the settlement draft: empty tier deck rebuilds from every hero of the tier not recruited, not a starting hero and not already revealed by this draft (so the second Agent is never re-dealt the first's reveal); pooled Candidates of the tier leave the pool exactly once and return on undo, recorded additively in the settlement detail (no schema bump, schema stays 8).
- The shuffle consumes the run RNG via the recorded rolls (`influence:reset:<tier>`); `awardForWin` offers `reveal` whenever the deck is non-empty or rebuildable heroes exist, and nothing-rebuildable yields Loot-only or no award instead of refusing the settlement — in the forced and the chosen paths alike.
- Tests (rules seam): option computation, reset draws, candidate exactly-once across commit/recruit/returnUnchosen, chosen-reveal drop, and undo restoring the exact pre-settlement pool/deck partition; the ticket-16 R04 progress fixture was corrected (it failed on the base branch too). Run by the integrator: influence + lifecycle 27/27.
