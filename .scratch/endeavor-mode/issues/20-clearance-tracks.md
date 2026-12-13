# 20: Clearance tracks, the set-aside deck and Life Model Decoy access

**What to build:** The shared Clearance document (printed pp. 11–12): four Aspect specializations, ten ranks bought with XP inside the Helicarrier, the fixed card each rank grants from the set-aside Clearance deck, the Mastery Units at ranks 09–10, and Life Model Decoy access at rank 05.

**Blocked by:** None (can start immediately).

**Status:** resolved (2026-12-13)

- [x] Transcribe pp. 11–12 exactly: the 24-card set-aside deck (Basics 7, Leadership 5, Justice 8, Protection 3, Aggression 1), each column's fixed card per rank, and the rank costs (02: 250, 03: 500, 04: 750, 05–08: 1,000, 09–10: 10,000 XP; 01 START).
- [x] The document is shared: each (column, rank) is claimed once between both Agents, proceeding down a column; a claimed card enters the claimer's Inventory.
- [x] Each Agent holds one current specialization, and the two Agents' specializations always differ; switching to an unclaimed specialization keeps everything already claimed and continues at that column's first unclaimed rank.
- [x] Ranks work as Helicarrier actions between Encounters, with the package's own refusals (insufficient XP, rank already claimed, specialization held by the other Agent).
- [x] The set-aside deck is a separate named list (one copy of each of the 24): claiming does not decrement Supply buckets, whose printed quantities (p. 14) already follow the set-aside.
- [x] Ranks 09 and 10 grant a Mastery Unit, not a card.
- [x] Reaching rank 05 grants that Agent Life Model Decoy access; reaching 05 again through a second specialization grants the Advanced LMD, replacing the standard access.
- [x] The hub's resource strip gains the Clearance tile: the Agent's current specialization name and highest rank claimed in it ("Commander 04").
- [x] Clearance state is derived from claim events in the history (claimed ranks, each Agent's current specialization as the last chosen/claimed track, LMD access and tier); no schema bump unless derivation proves impossible.

## Settled decisions

- Track shape is printed (pp. 11–12): 10 ranks × 4 specializations named by Aspect colour — THE COMMANDER (Leadership), THE CAVALRY (Protection), THE INFILTRATOR (Justice), THE TACTICIAN (Aggression); "each asset may only be unlocked once" across the shared document.
- Switching (printed p. 11; owner, 2026-12-13): free between Encounters to a specialization the other Agent does not hold; claimed ranks and cards are kept. The pre-first-claim commitment alternative was rejected as unprinted.
- Set-aside vs pool page (owner, 2026-12-13): the deck has 24 named cards, one copy set aside each (p. 11). The p. 14 pool page shows 18 zero entries: only 15 are clearance cards whose sole copy is set aside, 9 clearance cards keep pool copies because multiples exist, and Helicarrier/Brother Voodoo/Brawn are zero for other reasons (starter decks). Reading p. 14 quantities as the post-set-aside supply (p. 2) makes the pages agree; claiming therefore never touches a bucket.
- Life Model Decoy (pp. 11–12): rank 05 is where the four columns converge; each Agent crosses off their own checkbox. Advanced replaces standard, because its values strictly dominate and coexistence would change no decision. Using it in an Encounter is tickets 25–26.

## What landed

- Data: the shared document transcribed from printed pp. 11–12 (24-card set-aside deck; per-rank fixed cards and costs 250→10,000 XP), cross-checked against the pool page (15 zero entries, 9 pool-copy retentions).
- Rules: claim/choose-specialization derived from `clearance-claim`/`clearance-specialization` events (no schema bump) — shared claim-once progression down a column, free switching to an unheld specialization keeping claims, cards from the set-aside deck (Supply never decremented), Mastery Units at ranks 09/10, per-Agent LMD access with Advanced replacing standard (rank-05 crossings refused once Advanced). Clearance-origin copies are not sellable.
- Client: hub strip third tile ("Commander 04"), routed Clearance screen with the shared document, Follow/Claim under package refusals, claim confirmation; log/deck labels. Tests at data/rules/page-model/element seams. Run by the integrator: package 26/26, clearance client suites green.
