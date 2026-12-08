# 08: Advance H.E.R.O. progression and Recruit a Tier-B hero

**What to build:** Winning the three Tier-C Drop Zones advances an Agent's H.E.R.O. document, reveals shared candidates, and lets the Agent Recruit a Tier-B hero into Reality 01.

**Blocked by:**

- 05 — Show the Reality map and launch DZ-1 through DZ-3
- 06 — Settle a DZ victory and show Aftermath

**Status:** ready-for-agent

- [ ] Every implemented hero has a reviewed, curated Hero Tier; the Endeavor rulebook's original 31 assignments remain unchanged.
- [ ] A qualifying victory marks one Influence Slot for the Agent in the current Reality and Hero Tier.
- [ ] Completing an eligible slot uses the run's seeded RNG to reveal a hero from the next Hero Tier into the shared Candidate Pool, or offers the rulebook's tier-appropriate Loot Drop alternative when allowed.
- [ ] The player can inspect the shared Candidate Pool and Recruit one eligible candidate when all three Tier-C slots are marked.
- [ ] A Recruit consumes the selected hero, writes it into the next Hero-Tier cell of the same Reality and locks it to that Reality.
- [ ] Unchosen candidates return to the Influence Deck as the rules specify; the shared pool and the run history remain consistent after reload.
- [ ] A headless lifecycle test verifies three Tier-C wins, the reveal/choice path, Recruit, Hero Lock and deterministic replay.
