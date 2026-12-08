# 0001 — The Asset Pool is the rulebook's printed page, bucketed by Aspect, Card Tier and card

- **Status:** Accepted (2026-12-08, ticket 03)
- **Context:** `packages/endeavor` (the Endeavor campaign mode), its shop and every later economy rule (buy, sell,
  loot, R&D, clearance, achievements)
- **Supersedes:** the spec's original "copy the companion's 322-entry catalog" instruction

## Context

Endeavor's economy is a physical pool of cards. The rulebook prints it on page 14 of v2.2 as sixteen buckets — one
per Aspect and Card Tier — each listing card names with a quantity and a header total ("Basic A-Tier (35)").

Before this decision, the plan of record was to port `MC-endeavor-companion`'s `app/data/assetPoolCatalog.ts`: 322
entries keyed by MarvelCDB code. Reading the printed page against that file showed the companion is not a faithful
transcription:

|                                              | Printed page 14                         | Companion                                           |
| -------------------------------------------- | --------------------------------------- | --------------------------------------------------- |
| Entries                                      | 330                                     | 322                                                 |
| Copies                                       | 640 (headers total 645)                 | 596                                                 |
| Buckets                                      | 16 printed headers, one bucket per card | 322, with 55 names repeated across buckets          |
| Entries not on the page                      | —                                       | 31 (`Gentry`, `The Bros!`, `Honor Card`, …)         |
| Printed cards missing                        | —                                       | 90 (`Air Supremacy`, `Field Agent`, `Drop Kick`, …) |
| Quantity disagreements                       | —                                       | 79                                                  |
| Buckets above the page's own three-copy rule | 0                                       | 9 (`Concussive Blow` 6, `Avengers Tower` 6, …)      |

The companion's name-based placeholders (`Barrier`→`Energy Barrier`, `Gentry`→`Sentry`, `Spider-Man Peter P.`) are the
same drift seen from another side. Where they disagree, the printed page agrees with the game's own `@mc/content`:
`Quake` is Justice, `Avengers Tower` Basic, `Adam Warlock` Leadership, `Sky-Cycle` and `Teamwork` Leadership.

Two facts made the choice decidable rather than aesthetic:

1. Every one of the 330 printed names resolves to a real, playable player card in `@mc/content` (checked exhaustively
   on 2026-12-08: zero unresolved, zero outside `PLAYABLE_CARDS`, zero Aspect disagreements). There is no missing-card
   list to carry, and therefore no reason to keep a second, wrong table.
2. The pool's quantities **are** the economy. A Tier-S purchase is worth what its supply says; porting 596 copies
   where the page prints 640 would have shipped a different game.

## Decision

**The Asset Pool is the printed page.** Its data file (`packages/endeavor/src/data/assetPool.ts`) is a line-by-line
transcription: 330 entries, the page's own names (typos and quotation marks included), and the card id each resolves
to in `@mc/content`, taking the earliest printing where a title has many.

**The bucket is `(Aspect, Card Tier, card id)` — one bucket per card.** Not the printed header: `Spider-Man Peter P.`
prints in Basic A _and_ Justice A, and those are two printings (`27049`, `04045`), so the Aspect is part of the
identity. This is what makes "only one of each unique asset" enforceable and what lets a purchase take exactly one
card's copy. The sixteen printed headers survive as checksums (`POOL_PRINTED_TOTALS`), never as the pool.

**The lines win over four misprinted headers.** `basic A` prints 35 over 34 listed copies, `basic B` 43 over 42,
`protection S` 36 over 34 and `protection A` 42 over 41. Re-read at 600 DPI, every quantity on those buckets is
legible, none exceeds the page's own three-copy rule, and the lists are alphabetically complete; the page's other
twelve headers close exactly, proving the headers are meant to be copy sums. The pool is 640 copies, the page's 645
grand total is kept beside it, and the four deltas are named in the data file so the discrepancy cannot be quietly
rounded away.

## Consequences

- Every later economy rule reads this data: buy, sell, loot, R&D, the 1,000-XP "collect all X Assets" achievements.
  Changing it is a balance change, not a data chore, and now also a visible one.
- A card's supply is its own bucket, so "an offer whose copies the other Agent bought out" is expressible (ticket
  04's seam); with printed-group counts it would not have been.
- The companion stays untouched (D12) as a reference and as a source of rule fixtures — `its tests` are ported where
  they assert a rule; its catalogue is not a fixture and not a cross-check that can fail the build.
- The four overcounting headers mean an "assert every bucket closes on its header" test is impossible as stated. The
  data test asserts the headers _and_ the four documented exceptions, so a new transcription error still fails.
- Reprints are pinned to one printing per entry (the lowest card id). The mode does not model pack ownership, so this
  is invisible to a player and keeps the pool independent of which packs they own.
