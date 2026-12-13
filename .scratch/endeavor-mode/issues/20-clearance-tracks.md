# 20: Clearance tracks, the set-aside deck and Life Model Decoy access

**What to build:** The shared Clearance document (printed pp. 11–12): four Aspect specializations, ten ranks bought with
XP inside the Helicarrier, the fixed card each rank grants from the set-aside Clearance deck, the Mastery Units at ranks
09–10, and Life Model Decoy access at rank 05.

**Blocked by:** none (order only). Its in-Encounter _use_ is ticket 24.

**Status:** open

- [ ] Transcribe pp. 11–12 exactly: the 24-card set-aside deck (Basics 7, Leadership 5, Justice 8, Protection 3, Aggression 1), each column's fixed card per rank, and the rank costs (02: 250, 03: 500, 04: 750, 05–08: 1,000, 09–10: 10,000 XP; 01 START).
- [ ] The document is shared: each (column, rank) is claimed once between both Agents, proceeding down a column; a claimed card enters the claimer's Inventory.
- [ ] Each Agent holds one current specialization, and the two Agents' specializations always differ; switching to an unclaimed specialization keeps everything already claimed and continues at that column's first unclaimed rank.
- [ ] Ranks work as Helicarrier actions between Encounters, with the package's own refusals (insufficient XP, rank already claimed, specialization held by the other Agent).
- [ ] The set-aside deck is a separate named list (one copy of each of the 24): claiming does not decrement Supply buckets, whose printed quantities (p. 14) already follow the set-aside.
- [ ] Ranks 09 and 10 grant a Mastery Unit, not a card.
- [ ] Reaching rank 05 grants that Agent Life Model Decoy access; reaching 05 again through a second specialization grants the Advanced LMD, replacing the standard access.
- [ ] The hub's resource strip gains the Clearance tile: the Agent's current specialization name and highest rank claimed in it ("Commander 04").
- [ ] Clearance state is derived from claim events in the history (claimed ranks, each Agent's current specialization as the last chosen/claimed track, LMD access and tier); no schema bump unless derivation proves impossible.

## Plan

| Question                        | Source                                    | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Track shape                     | rulebook v2.2, printed pp. 11–12          | 10 ranks × 4 specializations named by Aspect colour: THE COMMANDER (Leadership), THE CAVALRY (Protection), THE INFILTRATOR (Justice), THE TACTICIAN (Aggression). "Each asset may only be unlocked once" across the shared document.                                                                                                                                                                                                                                                                                   |
| Switching specializations       | rulebook v2.2 p. 11; owner, 2026-12-13    | Free between Encounters to a specialization the other Agent does not hold; claimed ranks and cards are kept. The pre-first-claim commitment alternative was rejected as unprinted.                                                                                                                                                                                                                                                                                                                                     |
| Set-aside deck vs the pool page | rulebook pp. 2, 11, 14; owner, 2026-12-13 | The deck has **24** named cards with one copy set aside each (p. 11). The p. 14 pool page shows 18 zero entries: only 15 are clearance cards (their sole copy is set aside), 9 clearance cards keep pool copies because multiples exist, and Helicarrier/Brother Voodoo/Brawn are zero for other reasons (starter decks). Reading p. 14's quantities as the post-set-aside supply (p. 2: "not added to the asset pool (unless multiples exist)") makes the two pages agree; claiming therefore never touches a bucket. |
| Life Model Decoy                | rulebook pp. 11–12                        | Rank 05 is the convergence point of the four columns; each Agent crosses off their own checkbox. Advanced (second arrival) replaces standard: the advanced values strictly dominate, so coexistence would change no decision. Its in-Encounter use is ticket 24.                                                                                                                                                                                                                                                       |
| Where is the state kept?        | —                                         | Derived from claim events, like the influence checkboxes; schema stays 8.                                                                                                                                                                                                                                                                                                                                                                                                                                              |

## What landed

(Filled when the ticket is resolved.)
