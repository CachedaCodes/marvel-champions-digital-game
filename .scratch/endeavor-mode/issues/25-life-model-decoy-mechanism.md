# 25: Spike — how a Life Model Decoy replacement triggers inside an Encounter

**What to build:** A decision, not a feature: prove (or refute) that an once-per-Encounter LMD replacement can trigger inside a real game without editing the engine or content packages, by prototyping the most promising route end to end in miniature.

**Blocked by:** 20 (access and Advanced state exist to trigger from).

**Status:** ready-for-agent

- [ ] Evaluate the candidate mechanisms against the fork's hard rule (no `packages/engine` or `packages/content` edits; design §11/D2): the SHIELD Tech precedent in the campaign-card machinery first, then Endeavor-registered campaign content, then anything else the codebase offers.
- [ ] Prototype the best route far enough to prove an in-game, once-per-Encounter, per-Agent activation with a choice of effect (+HP to a hero, or −threat on a scheme) can fire in a real Encounter and be recorded in its log.
- [ ] Record the decision in this ticket: the mechanism chosen and why, or the exact wall hit — which engine/content capability is missing — so the owner can reopen D2 knowingly if it comes to that.
- [ ] No production behaviour ships from the spike; ticket 26 builds the real thing on the proven route.

## Settled decisions

- Why a spike exists at all: the LMD is a printed Endeavor invention, not a shipped Marvel Champions card, so no existing ability script covers it; and the fork forbids the two packages where a new in-game verb would naturally live.
- The SHIELD Tech cards are the precedent to beat: Endeavor already ships campaign cards whose in-Encounter lives are handled without engine edits, so the question is whether the LMD's _activated, optional, once-per-Encounter_ shape fits the same machinery.
- Success criterion is a running miniature, not an essay: the activation fires in a real Encounter, with its choice, once per Agent, and lands in the game log.
