# 22: Mastery Units and the Mastery loadout

**What to build:** Mastery as capacity: Units earned from completed Realities, Decorations and Clearance ranks 09–10,
Galaxy's Most Wanted Market Cards possessed freely and equipped up to capacity, counted in the deck at launch.

**Blocked by:** ticket 20 (Clearance rank 09/10 Units) and ticket 21 (Decoration and Reality-completion Units).

**Status:** open

- [ ] The Mastery deck is the GMW Market cards (#16150–16177 in content terms), **excluding Milano-specific cards**; identify both sets from the content data in the ticket and assert the exclusion.
- [ ] The deck is shared and holds one copy of each: taking a card removes it for both Agents.
- [ ] Taking a card is free between Encounters; possession costs no capacity.
- [ ] Each Agent equips a loadout whose total `unitCost` never exceeds their Mastery Units; equipping happens on the deck screen between Encounters, never in the launch dialog.
- [ ] Equipped Mastery Cards count in the deck like any other card: Deploy builds the launched deck including the loadout, and the existing 40–50 validation applies unchanged. The loadout belongs to the Agent, not to the deployed hero or its Reality.
- [ ] The Unit balance is derived, never stored: 1 per completed Reality (last playable tier's boxes complete, ticket 21), 1 per Decoration, 1 per Clearance rank 09 and 10 claimed. Units are never spent.
- [ ] No schema bump if the loadout derives from equip events in the history; if a stored field proves necessary, raise the schema cost (old runs are deleted on load) in the ticket before choosing it.

## Plan

| Question                  | Source                                  | Decision                                                                                                                                                                                                                                                 |
| ------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What a Mastery Unit is    | rulebook pp. 7–8, 13; owner, 2026-12-13 | Capacity, not currency: "Mastery units are not spent… swap various mastery cards depending on your current build, to the maximum of your available mastery units." Settles design §10 question 2: a Market card's `unitCost` is the cost the mode means. |
| Permanent deck vs loadout | rulebook p. 8; owner, 2026-12-13        | Loadout. "Added permanently to your deck" describes possessing; the swap sentence governs equipping. The permanent-on-gain reading was rejected: it contradicts the swap rule.                                                                           |
| Obtaining cards           | owner decision, 2026-12-13              | Free possession from the shared Market deck; capacity gates only equipping. Capacity-gated obtaining was rejected: it makes the possessed pool depend on the moment of taking, which no printed sentence states.                                         |
| Deck-size counting        | owner decision, 2026-12-13              | Counted. The official campaigns' `maximumOnly` precedent was weighed and set aside: Endeavor adds the cards to the deck, and one validation for the launched deck beats a second, invisible ceiling.                                                     |
| Sources of Units          | rulebook pp. 8, 12, 13                  | Completed Reality (1), each Decoration (1), Clearance ranks 09 and 10 (1 each). No starting amount is printed; a run starts at zero.                                                                                                                     |
| Where is the state kept?  | —                                       | Balance derived (like achievements); loadout carried by equip events. Schema stays 8 unless the ticket proves otherwise.                                                                                                                                 |

## What landed

(Filled when the ticket is resolved.)
