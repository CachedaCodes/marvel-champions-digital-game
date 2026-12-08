# 03: Restock the Helicarrier from the shared Asset Pool

**What to build:** A player can open the Helicarrier and restock its three persistent shop spaces from Endeavor's shared Asset Pool, including seeded Aspect rolls and explicit Agent's Choice resolution.

**Blocked by:** 01 — Create and resume a two-Agent run

**Status:** ready-for-agent

- [ ] The shared Asset Pool starts with the 322-entry Endeavor catalog and its specified quantities, with availability bucketed by Card Tier and card identity.
- [ ] Each catalog entry is either mapped to a game card or explicitly classified as a legacy/special entry; no entry is silently dropped because its identifier is not a MarvelCDB-style card code.
- [ ] The Helicarrier always presents one Tier-B, one Tier-A and one Tier-S space, with the correct purchase costs visible.
- [ ] Restock requires confirmation and performs one seeded D6 Aspect Roll per space; a result of 6 remains unresolved until the player chooses an Aspect.
- [ ] Resolved spaces select an eligible offer from the matching pool bucket, falling back only as the Endeavor rules specify.
- [ ] Restock state and every roll are persisted in the run; opening the Helicarrier does not reroll offers, and Restock does not reserve or decrement pool quantities.
- [ ] Tests verify the public shop behavior, pool quantities and bucket identity against the companion's compatible fixtures.
