# 0002 — An owned Asset carries its source, and the starter package is Assets outside the pool

- **Status:** Accepted (2026-12-08, ticket 04)
- **Context:** `packages/endeavor` (Agent ownership, the deck screen, and every later economy rule: sell, loot,
  clearance, SHIELD Tech)
- **Supersedes:** nothing; it refines ticket 03's `OwnedAsset`, which recorded only `(cardTier, cardId)`

## Context

Ticket 03 made every pool copy its own bucket, `(Aspect, Card Tier, card id)`, so a purchase takes exactly one card and
a supply can express "the last copy was bought". The remaining question is what an Agent _owns_, and the rulebook gives
two different origins for a card in a deck:

- The **Asset Pool** page 14 is a physical pool with printed quantities; buying takes a copy out of it.
- **Suit-Up** deals a fixed 25-card starter package (page 3). Those cards are not in the pool and are not counted
  against it. The same title can be in both places: the pool prints two `Haymaker` (Basic C), and the Aggression
  package deals a third.

With a quantity-only model, "an Agent owns 3 Haymakers" cannot say whether removing one should go back to a bucket. If a
package card is returned to its bucket, the bucket rises above the page's printed quantity; if a pool card is not, the
pool leaks copies. Selling is out of scope in this ticket, but the refusal has to be expressible now because it is the
ownership model itself that decides it.

The model also has to survive the two Agents. Each Agent owns its own copy of an Asset; buying one for Agent 1 must not
touch Agent 2's Assets or XP, and a package card is shared by neither.

## Decision

**An owned Asset records where it came from.**

```ts
interface OwnedAsset {
  readonly cardId: CardId;
  readonly cardTier: CardTier | null; // null for a package card: no bucket ever held it
  readonly source: "package" | "pool";
}
```

`source: "pool"` means the copy left the bucket named by `(aspect, cardTier, cardId)`; `source: "package"` means Suit-Up
dealt it and no bucket was ever involved. A later source (loot, clearance, SHIELD Tech) joins the same union with its
own value rather than being inferred from a null.

**The starter package is dealt as Assets; the pool keeps its printed quantities.** Suit-Up builds each Agent's
`deckAssets` from the package list `startingDeckFor` returns, with `cardTier: null` and `source: "package"`. Nothing is
taken out of `shared.assetPool`, so the pool is 640 copies at every Suit-Up and an Agent may own a title the pool also
holds.

**Every owned Asset lives in exactly one of `deckAssets` and `generalAssets`**, and the stored `deck` is rebuilt from the
identity set plus `deckAssets` after every move. A card is owned by being in one of those lists, never by being in the
deck alone. The identity set is not an Asset at all, so no move can reach it.

## Consequences

- The pool and the package cannot drift: a package card never returns to a bucket, so a pool supply can never exceed the
  page's printed quantity, and a refused sell (a later ticket) has a reason it can state.
- Three copies of `Haymaker` are three owned Assets — two `{01087, "C", "pool"}` and one `{01087, null, "package"}` —
  and the deck's three-copy-by-title rule groups them by _title_, not by id or source. The owner's example is a test.
- Identity is `(cardId, cardTier, source)`, so two pool copies of one card are two identical Assets. A move removes or
  adds one copy; the screen groups them into one row with a quantity.
- Record schema 2 → 3 (the shape changed). The mode version stays `"2"`: the catalogue, packages and tiers did not move.
  A run of another schema is still deleted, not migrated.
- Sell, trade and R&D read `source`: only a `"pool"` Asset has a bucket to return to. A `"package"` Asset can be left out
  of a deck but not sold back into the pool.
