# 06: Settle a DZ victory and show Aftermath

**What to build:** After a player wins an Endeavor Encounter, the game awards the DZ reward and its Loot automatically, explains the awards in Aftermath and saves the result exactly once.

**Blocked by:**

- 03 — Restock the Helicarrier from the shared Asset Pool
- 05 — Show the Reality map and launch DZ-1 through DZ-3

**Status:** ready-for-agent

- [ ] A victory awards both Agents the selected DZ's XP and three Loot Drops.
- [ ] Each Loot Drop resolves through the Endeavor Reward Table and Aspect Roll, lets the player select an eligible Asset, falls back through lower Card Tiers when necessary, and awards the correct XP Compensation when supply is exhausted.
- [ ] Shawarma supply is finite for the run; an exhausted Shawarma result uses the specified compensation.
- [ ] Aftermath presents settlement lines with their source and the resulting Agent XP, inventory and progression changes.
- [ ] Leaving Aftermath commits the settlement once; reopening or reloading does not award it again, and the run history records the Encounter, rolls and rewards.
- [ ] A saved Encounter replay produces the same settlement for the same run state and seed.
- [ ] One Playwright journey creates a two-Agent run, visits and restocks the Helicarrier, launches an available Encounter, sees its Aftermath, returns to the run and confirms the visible state survives reload.
