# 04: Buy and equip Assets

**What to build:** An Agent can buy an eligible Helicarrier offer, own it as a General Asset and move it into or out of their run-owned deck according to the confirmed Endeavor deck rules.

**Blocked by:**

- 02 — Clarify first-slice deck and loss rules
- 03 — Restock the Helicarrier from the shared Asset Pool

**Status:** ready-for-agent

- [ ] Buying charges the selected Agent 250 XP for Tier B, 500 XP for Tier A or 1,000 XP for Tier S.
- [ ] A purchase is refused if the Agent lacks the XP or has not unlocked the offer's Aspect.
- [ ] A successful purchase moves exactly one Asset from its `(Card Tier, card identity)` pool bucket into that Agent's General Assets and marks the shop space sold.
- [ ] Buying one offer does not consume any other Agent's XP or alter that Agent's General Assets.
- [ ] The Agent can move an owned Asset between General Assets and their deck.
- [ ] The run deck is held to 40–50 counted cards, identity and permanents excluded (RRG v1.8 p. 49), keeps the identity set at its printed quantities and never holds more than 3 copies of a title.
- [ ] A card enters the deck only if the Agent owns it and its Aspect is Basic, one the Agent has unlocked, or one the hero's own deckbuilding rule allows; buying stays gated by the Agent's unlocked Aspects (Basic is one of them from Suit-Up).
- [ ] The flow refuses to sell, discard or equip a card in a way that would create an unowned copy or corrupt its Asset Pool identity.
- [ ] An Agent may remove owned starter cards from the deck down to the 40-card floor to make room for Assets; the identity set never leaves.
- [ ] Changes persist after reload and are recorded in the run history.
