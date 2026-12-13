# 18: Influence Deck Reset when a tier runs out of heroes

**What to build:** The fallback the rulebook promises when the Agents run out of heroes to reveal: rebuild the empty
tier's Influence Deck mid-settlement, so a victory is never refused settlement for want of a reveal.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] When a reveal is drawn and that tier's Influence Deck is empty, the deck is rebuilt from every hero of the tier who is neither recruited (in either document) nor a starting hero — including unrecruited Candidates of that tier, who leave the pool back into the deck.
- [ ] The rebuild is shuffled from the run's own RNG stream and recorded in the roll log with its purpose and the rebuilt size.
- [ ] The influence award offers `reveal` when the deck is non-empty **or** rebuildable heroes exist, so exhaustion by the first Agent's reveal resets for the second instead of failing the draw.
- [ ] When nothing can be rebuilt and no Candidate of the tier exists, the winning box still marks but earns no award, never a refused settlement.
- [ ] Recruited and starting heroes never return through a reset; Candidates of other tiers are untouched.
- [ ] No record-schema change.

## Settled decisions

- The rulebook prints no named per-tier reset ("shuffle all heroes together", p. 8; "shuffle the influence decks and start fresh", p. 15 FAQ). The per-tier scope is the owner's reading (2026-12-13), keeping tiers pure.
- Candidates of the tier return to the deck on rebuild ("start fresh"); the never-revealed-only rebuild was rejected because it can be vacuous while heroes sit collected.
- The trigger is at draw time inside the settlement draft, not at award computation, covering mid-settlement exhaustion.
- Fallback chain when nothing is rebuildable: Loot only if a Candidate of the tier exists (the existing rule), else no award.
