# 07: Settle encounter-event and loss rewards

**What to build:** The Aftermath settlement includes Endeavor's additional rewards from minion defeats, side schemes, modular sets and losses, with credit and DZ progression applied correctly.

**Blocked by:**

- 02 — Clarify first-slice deck and loss rules
- 06 — Settle a DZ victory and show Aftermath

**Status:** ready-for-agent

- [ ] A credited minion defeat grants the responsible Agent a Loot Drop by the minion's printed health: 2–4 gives L-1, 5–7 gives L-2, and 8 or more gives L-3.
- [ ] Each completed side scheme grants 50 XP to both Agents as the documented house rule, and the Aftermath identifies it as such.
- [ ] Modular-set XP and Loot are settled for both Agents using the selected sets and Endeavor's rule that only the two highest-tier sets count where applicable.
- [ ] A loss awards both Agents the XP and Loot Drop for the Encounter difficulty: Standard I (150 XP/L-2), Standard II (200 XP/L-3), Expert I (250 XP/L-4), or Expert II+ (300 XP/L-5).
- [ ] A lost Encounter does not complete the DZ or mark an Influence Slot; a win still applies its DZ reward and progression once.
- [ ] SHIELD Tech after a loss follows the decision recorded in ticket 02; no unrecorded fallback behavior is introduced.
- [ ] Headless integration tests use actual game outcomes and per-seat minion credit, and verify provenance, persistence, replay and settlement idempotency.
