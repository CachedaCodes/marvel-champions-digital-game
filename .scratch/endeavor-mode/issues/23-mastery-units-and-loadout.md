# 23: Mastery Units and the Mastery loadout

**What to build:** Mastery as capacity: Units earned from completed Realities, Decorations and Clearance ranks 09–10, Galaxy's Most Wanted Market Cards possessed freely and equipped up to capacity, counted in the deck at launch.

**Blocked by:** 20 (Clearance rank 09/10 Units), 21 (Decoration and Reality-completion Units).

**Status:** resolved (2026-12-13)

- [x] The Mastery deck is the GMW Market cards, **excluding Milano-specific cards**; identify both sets from the content data in the ticket and assert the exclusion.
- [x] The deck is shared and holds one copy of each: taking a card removes it for both Agents.
- [x] Taking a card is free between Encounters; possession costs no capacity.
- [x] Each Agent equips a loadout whose total cost never exceeds their Mastery Units; equipping happens on the deck screen between Encounters, never in the launch dialog.
- [x] Equipped Mastery Cards count in the deck like any other card: Deploy builds the launched deck including the loadout, and the existing 40–50 validation applies unchanged. The loadout belongs to the Agent, not to the deployed hero or its Reality.
- [x] The Unit balance is derived, never stored: 1 per completed Reality (last playable tier's boxes complete, ticket 21), 1 per Decoration, 1 per Clearance rank 09 and 10 claimed. Units are never spent.
- [x] No schema bump if the loadout derives from equip events in the history; if a stored field proves necessary, raise the schema cost (old runs are deleted on load) in the ticket before choosing it.

## Settled decisions

- What a Mastery Unit is (pp. 7–8; owner, 2026-12-13): capacity, not currency — "Mastery units are not spent… swap various mastery cards depending on your current build, to the maximum of your available mastery units." This settles design §10 question 2: a Market card's printed cost is the cost the mode means.
- Permanent deck vs loadout (owner, 2026-12-13): loadout. "Added permanently to your deck" describes possessing; the swap sentence governs equipping. The permanent-on-gain reading was rejected because it contradicts the swap rule.
- Obtaining cards (owner, 2026-12-13): free possession from the shared Market deck; capacity gates only equipping. Capacity-gated obtaining was rejected: it makes the possessed pool depend on the moment of taking, which no printed sentence states.
- Deck-size counting (owner, 2026-12-13): counted. The official campaigns' not-counted precedent was weighed and set aside: Endeavor adds the cards to the deck, and one validation for the launched deck beats a second, invisible ceiling.
- Sources of Units (pp. 8, 12, 13): completed Reality (1), each Decoration (1), Clearance ranks 09 and 10 (1 each). No starting amount is printed; a run starts at zero.

## What landed

- Units derived, never stored: completed Realities (standing wins replay, unioned with standing payment realities so pre-feature records count once), Decorations (standing payments ∪ derived completed blocks, name-keyed), Clearance ranks 09/10 per Agent.
- Market deck identified from content data: `specificTo` the_market with a numeric `unitCost` (28 cards, 16150–16177) minus Milano-specific by MILANO MOD trait (8) = 20-card shared deck, pinned by literal tests. Possession (free, one copy shared) and loadout derive from `mastery-take/equip/unequip` events (schema stays 8); the required loadout parameter on deck rebuilds makes silent omission a compile error, and equip/unequip judge the prospective stored deck (40–50) before writing.
- Launch/Deploy rebuilds include the equipped loadout counted toward 40–50 with no double-count across launches; Trade swap judging includes it under every hero. Deck screen gains the Mastery loadout section (capacity, Take/Equip/Unequip with package refusals).
- Tests at data/rules/launch/page-model/screen/element seams. Run by the integrator: package 107/107 pre-merge; merged launch/mastery/trade/settlement 126/126 and deck/map client 50/50.
