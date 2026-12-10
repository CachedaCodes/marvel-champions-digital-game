# 10: Sell an owned Asset back to the Supply

**What to build:** An Agent can sell a Supply-origin Asset — in the deck or in General Assets — for the rulebook's flat
price, its copy returns to the bucket it came from, and the sale is recorded as one event.

**Blocked by:** none (04 landed 2026-12-08).

**Status:** resolved (2026-12-10)

- [x] Selling pays 50 XP for a Basic Aspect card and 100 XP for any other Aspect, regardless of Card Tier (rulebook v2.2 p. 10: _"Basic aspects are worth 50 XP each. Colored aspects are worth 100 XP each (regardless of rarity tier)"_).
- [x] The copy returns to its bucket `(Aspect, Card Tier, card id)`, never above page 14's printed quantity.
- [x] A starter-package copy and a Shawarma copy are refused with the reason, and the button says why (ADR 0003).
- [x] Selling from the deck is refused when it would leave the deck below 40 counted cards; the refusal is the deck rule's own sentence, not a second copy of it.
- [x] Selling from General Assets needs no deck check.
- [x] A refused sale writes nothing: no XP, no pool copy, no event.
- [x] A sale appends exactly one `sell` event carrying the Agent, the card, its Card Tier, its source and the XP.
- [x] The deck screen shows the price before writing and asks for confirmation.
- [x] The record schema stays 7: a new event kind is additive, so a run written before this ticket still reads and writes.

## Plan

_Decided with the owner on 2026-12-10 from the rulebook itself (printed p. 10) and ADR 0003._

| Question               | Decision                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Price                  | `basic` 50 XP, every other Aspect 100 XP; the Card Tier is never read.                                                                |
| Where the copy goes    | Back to its own bucket. A package or Shawarma copy was never in one, so it is not sellable at all.                                    |
| Where the button lives | The deck screen: one `Sell · N XP` per row, in the deck and in General Assets. The identity set has no button.                        |
| Confirmation           | The first press selects the Asset and shows `Sell <name> for <xp> XP? The copy returns to the Supply.`; the write happens on confirm. |
| Selling from the deck  | Allowed while the deck stays legal; refused otherwise with the deck rule's message.                                                   |
| History                | One `sell` event: `Agent 1 sold Haymaker for 50 XP.`, detail `{ cardId, cardTier, source, xp }`.                                      |

Out of scope: trading the copy to the other Agent (a later ticket), and selling while an Encounter is in progress (the
launch gate of ticket 13 blocks that window).

### What landed

- `packages/endeavor/src/rules/sell.ts`: `sellValueOf`, `sellPriceOf`, `supplyEntryOf` and `sellAsset`, with the copying,
  the bucket return and the one event. `indexOfOwnedAsset` moved out of `deck.ts`'s private helpers so a sale finds the
  Asset with the same identity rule a move uses.
- `SellProblemCode` in `problems.ts`; `SellDetail` and the `"sell"` event kind in `run/types.ts` (schema stays 7: the
  union is additive, so old runs still read).
- The deck page: a `Sell · N XP` button under each row's move, dimmed with the package's own reason for a package or
  Shawarma copy, and one confirmation line before the write.
- Tests: `rules/sell.test.ts` (price, deck legality, refusals, the bucket ceiling, the event) plus the page model, the
  screen (press → confirm → one write; press → keep → none) and the page element.
