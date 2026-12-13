# 19: Research and Development (R&D) asset bundles

**What to build:** The Helicarrier's R&D action: for 750 XP, an Agent chooses an Aspect, rolls a D6 and receives the
printed bundle of that Aspect from the Supply.

**Blocked by:** none (order only; §6 places it next).

**Status:** open

- [ ] R&D costs 750 XP, paid before the roll; the D6 is drawn from the run's stream and recorded in the roll log.
- [ ] The bundle by face, all of the chosen Aspect: 1–2 → 3× Tier-B, 3–4 → 1× Tier-B + 1× Tier-A, 5–6 → 1× Tier-S.
- [ ] The Aspect is chosen from the Agent's **unlocked** Aspects only (basic, starting or learned).
- [ ] Cards are drawn sequentially from the Supply buckets of that Aspect and Tier, decrementing supply, and enter the buyer's Inventory (General Assets).
- [ ] Per card, an empty bucket falls back one tier within the Aspect (S→A→B); below B the card pays 100 XP compensation instead (the loot cascade).
- [ ] No per-visit or per-Agent limit (none is printed); available exactly when the other Helicarrier actions are (between Encounters, no pending Settlement draft, no debrief owed).
- [ ] The purchase, roll face and granted cards are recorded as a run event, so the Assets checklist (ticket 21) can replay them as grants.
- [ ] Refusal when the Agent cannot pay names the package's own words, like Buy's.

## Plan

| Question                      | Source                       | Decision                                                                                                                                                                                                                                                                                                 |
| ----------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cost and bundle table         | rulebook v2.2, printed p. 10 | 750 XP; "purchase an asset bundle of a chosen aspect", D6 1–2: 3×B, 3–4: B+A, 5–6: S. The Helicarrier display summary agrees ("R&D: 750 XP. Receive a bundle of assets").                                                                                                                                |
| Which Aspects may be chosen?  | owner decision, 2026-12-13   | Unlocked only. Two precedents conflicted: loot grants locked-Aspect cards (no unlock check in `rules/loot.ts`), but Buy refuses a locked Aspect (`rules/shop.ts`). R&D is a purchase like Buy, so the Buy gate governs; the printed sentence names no restriction, recorded here as the owner's reading. |
| Where do the cards come from? | owner decision, 2026-12-13   | From the Supply, decrementing buckets. The printed R&D paragraph does not say (Learn's does, explicitly); the alternative — free copies outside the pool — would break the printed "no more than 3 of any card" supply (p. 14).                                                                          |
| Supply exhaustion mid-bundle  | owner decision, 2026-12-13   | Per-card downward fallback within the Aspect, then 100 XP per impossible card. The all-or-nothing refund was rejected: the paid roll should always pay its value.                                                                                                                                        |
| Where is the state kept?      | —                            | No new stored fields expected: XP and Supply already exist, and the grant is a history event. If the event union forces a record change, raise it in the ticket (schema bumps delete old runs). Record schema stays 8 unless proven otherwise.                                                           |

## What landed

(Filled when the ticket is resolved.)
