# 24: Trade Assets, XP and learned Aspects between Agents

**What to build:** The printed free trade (p. 10) on the Helicarrier: Inventory Assets and XP move between the Agents in single confirmed movements, and learned Aspects can be swapped whole.

**Blocked by:** None (can start immediately; last by §6 order only).

**Status:** resolved (2026-12-13)

- [x] Available exactly when the other Helicarrier actions are (between Encounters; never behind a pending Settlement draft, an owed debrief or the delete question).
- [x] Any Inventory (General) Asset may move to the other Agent in one confirmed movement; decked Assets move only after being unequipped on the deck screen. Uneven trades and outright gifts are allowed.
- [x] XP moves in a chosen amount within the giver's balance; an Agent's XP never goes negative.
- [x] Swap Aspects exchanges each Agent's **learned** Aspects (unlocked beyond basic and their starting Aspect); `startingAspect` never moves.
- [x] A Swap Aspects is refused before confirming if either Agent's current deck would become illegal under the Aspect rules (validated with the package's own deck checks).
- [x] Every movement is a run event (for the run log); trades are not grants, so the Assets checklist (ticket 21) is unaffected.
- [x] No netcode and no second device: both Agents live on this one, per design decision D4.

## Settled decisions

- Trade rules are printed (p. 10): "Agents may trade both assets and XP freely. It is not required to be an even trade." No limit, cost or evenness is printed. This settles design §10 question 3: a simple screen on this device, no netcode.
- Which Assets move (owner, 2026-12-13): Inventory only. The printed text restricts nothing, but moving a decked Asset mid-build can strand an illegal deck; unequip-first is the existing flow and keeps every intermediate state legal.
- Granularity (owner, 2026-12-13): one movement per confirmation (no atomic cart): gifts are legal, so no simultaneity needs protecting.
- "Swap Aspects" (owner, 2026-12-13): the Helicarrier display prints "Trade Assets & Swap Aspects: Free action" and the body never defines it. The owner's reading: swapping **learned** Aspects only. Swapping full unlock sets was rejected: it makes a titular Aspect portable, which the deck-by-starting-Aspect builds never intended.
- Legality validation (owner, 2026-12-13): mandatory and prior. An unvalidated swap can strand a deck illegal at the next launch, possibly with no XP to relearn; the package's own validation judges, like Buy's refusal does.

## What landed

- Rules: `tradeAsset` (Inventory only), `tradeXp` (whole positive amount within balance) and `swapAspects` (learned-only exchange, blocked before confirming when post-swap either Agent's deck would be illegal under
  every hero identity in their document, both validation layers); each movement is one run event; schema stays 8.
- Hub: Trade section mirroring Learn's gating — per-giver General Assets, strict shared XP text parser, effective resulting learned sets in the swap question, one confirmation per movement; run-log labels.
- Tests at rules/page-model/screen/element seams. Run by the integrator: trade 17/17; hub suites green after the integrator's central stale-expectation fixes.
