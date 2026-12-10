# 11: Learn a second Aspect

**What to build:** An Agent can spend 2,500 XP to unlock Justice or Leadership and receive that Aspect's pack from the
Supply into their General Assets.

**Blocked by:** none (04 settled ownership and the Aspect gate).

**Status:** resolved (2026-12-10)

- [x] The action costs exactly 2,500 XP, charged to the Agent who learns it, from the Helicarrier (rulebook v2.2 p. 10: _"To individually unlock either Justice or Leadership aspect, agents must spend 2500 XP each"_).
- [x] Only Justice and Leadership can be learned, once each per Agent; Basic and the starting Aspect are already unlocked and the action is not offered for them.
- [x] Paying pulls 8 Tier-B, 5 Tier-A and 2 Tier-S assets of that Aspect from the Supply into the Agent's General Assets (the rulebook's "inventory").
- [x] Every draw comes from the run's stream, one roll entry per draw, so the same run and seed pull the same pack.
- [x] A bucket that cannot fill its roll falls down the tier chain as a Loot Drop does; a pack the Supply cannot complete is still charged and the log records the shortfall.
- [x] The newly unlocked Aspect widens the deck gate (`unlockedAspects`): cards of it may now be equipped, and the stored deck is untouched by the purchase.
- [x] The action is offered between Encounters only, and is refused while an Attempt is active (rulebook: _"None of these actions may be taken while engaged in an encounter"_).
- [x] The run history records one `learn-aspect` event with the Agent, the Aspect, the 2,500 XP and the cards gained.

## Plan

_Decided with the owner on 2026-12-10: the manual's own numbers, and the short-supply edge settled by the owner._

| Question               | Decision                                                                                                                          |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Who pays               | The Agent who learns it: per-Agent, never shared.                                                                                 |
| Which Aspects          | Justice or Leadership only, one unlock of each per Agent.                                                                         |
| What the pack is       | 8×B, 5×A, 2×S of that Aspect, pulled from the Supply into **Inventory** (General Assets), never straight into the deck.           |
| Short supply           | The 2,500 XP is charged anyway; an empty bucket falls down the chain like a Loot Drop, and anything still missing is only logged. |
| Where the action lives | The Helicarrier, with a confirmation, because it spends more XP than any other action.                                            |

### What landed

- `packages/endeavor/src/rules/learn.ts`: `learnCheck` (attempt, learnable Aspect, already unlocked, XP) and `learnAspect`
  (15 weighted draws in the pack's printed order, the Loot chain for an empty tier, a short Supply still charged, one
  `learn-aspect` event). The run keeps schema 7: a new event kind is additive.
- The Helicarrier page: a "Learn an Aspect" section with one row per Agent, two `Learn Justice/Leadership · 2,500 XP`
  buttons carrying the package's own refusal, and one confirmation before the write. Hidden while a Settlement draft is
  pending or a debrief is owed, like the shop.
- Tests: `rules/learn.test.ts` (check, pack composition, determinism, the deck gate, the chain, the shortfall, the event),
  the hub page model, the hub screen (press → confirm → one write; press → keep → none) and the page element.
