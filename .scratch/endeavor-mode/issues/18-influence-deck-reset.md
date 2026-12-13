# 18: Influence Deck Reset when a tier runs out of heroes

**What to build:** The fallback the rulebook promises when the Agents run out of heroes to reveal: rebuild the empty tier's
Influence Deck mid-settlement, so a victory is never refused settlement for want of a reveal.

**Blocked by:** none.

**Status:** open

- [ ] When a reveal is drawn and that tier's Influence Deck is empty, the deck is rebuilt from every hero of the tier who is neither recruited (in either document) nor a starting hero — including unrecruited Candidates of that tier, who leave the pool back into the deck.
- [ ] The rebuild is shuffled from the run's own RNG stream and recorded in the roll log with its purpose and the rebuilt size.
- [ ] `awardForWin` offers `reveal` when the deck is non-empty **or** rebuildable heroes exist, so a mid-settlement exhaustion (second Agent's reveal) resets instead of failing the draw.
- [ ] When nothing can be rebuilt and no Candidate of the tier exists, the winning box still marks but earns no award (null), never a refused settlement.
- [ ] Recruited and starting heroes never return through a reset; Candidates of other tiers are untouched.
- [ ] No record-schema change: the decks and pool already live in `shared`.

## Plan

| Question                              | Source                     | Decision                                                                                                                                                                                                                                                                            |
| ------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Is there a per-tier reset in print?   | rulebook v2.2, pp. 8, 15   | No named per-tier rule is printed: p. 8 says "If agents ever run out of heroes during the campaign, shuffle all heroes together" and the p. 15 FAQ "shuffle the influence decks and start fresh". The per-tier scope below is the owner's reading (2026-12-13), keeping tiers pure. |
| What returns to the deck?             | owner decision, 2026-12-13 | Every hero of the tier not recruited and not a starting hero, **including** unrecruited Candidates of that tier (they leave the pool). "Start fresh" excludes the never-revealed-only rebuild, which can be vacuous while heroes sit collected.                                     |
| When does it trigger?                 | owner decision, 2026-12-13 | At draw time inside the settlement draft, not at award computation, so exhaustion by the first Agent's reveal is covered for the second.                                                                                                                                            |
| What if still nothing can be offered? | —                          | Reveal if deck or rebuild has a hero; else Loot if a Candidate of the tier exists (today's rule); else no award. The settlement itself never refuses for this.                                                                                                                      |
| Where is the state kept?              | —                          | Nothing new: `shared.influenceDeck` and `shared.candidates` already hold the decks and pool. Record schema stays 8.                                                                                                                                                                 |

## What landed

(Filled when the ticket is resolved.)
