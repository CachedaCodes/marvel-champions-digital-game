# 22: Sending a hero On Leave

**What to build:** The Realities achievements' choice (p. 13): instead of the high Loot Drop, an Agent retires one recruited hero from its Reality — the hero returns to its tier's Influence Deck to be recruited again later.

**Blocked by:** 21 (achievement completion detection and the settlement-draft award machinery).

**Status:** resolved (2026-12-13)

- [x] Completing Realities #01–#03 offers L-6 Drop **or** On Leave; #04–#05 offer L-7 Drop or On Leave. The choice is an award choice inside that settlement's draft, answered per Agent in the Aftermath like the influence awards.
- [x] On Leave names one of the Agent's own **recruited** heroes (never a starting hero), from any Reality or tier in their document.
- [x] The hero's card returns to its tier's Influence Deck, its document cell empties, and the normal derived recruit flow asks that cell again when its turn comes (`progressOf` reaches it as any other empty target).
- [x] With no eligible hero, the Drop is forced; there is no third option and no way to bank the choice.
- [x] The sent hero can only return as a Candidate by being revealed again from its tier deck (reset rebuilds include it like any unrecruited hero of the tier); Hero Lock then binds it to the Reality that recruits it next.
- [x] The choice and the hero sent are recorded with the settlement, so undoing that settlement reverts the leave with its rewards.

## Settled decisions

- Printed basis (pp. 8, 13): "Heroes can be retired from a reality in which they were previously recruited in order to be recruited again in the future… add their hero card back to the respective tier of the hero influence deck" and the ability is "gained by completing various achievements". The Realities lines print the choice itself: "Send A Hero On Leave, or L-6 Drop" (#01–#03), "or L-7 Drop" (#04–#05).
- Moment (owner, 2026-12-13): the complete choice in the draft, not a banked permission spent later at the Helicarrier.
- Scope (owner, 2026-12-13): any recruited hero of the Agent's document, not only the just-completed Reality's — a completed-Reality-only rule would strand early-Reality heroes forever once their moment passes.
- Starting heroes excluded (owner, 2026-12-13): the R01 Tier-C cell has no derived refill path, so sending a starting hero on leave would break the document.
- Cell emptied (owner, 2026-12-13): the manual does not say; the emptied cell reuses the existing recruit flow instead of inventing a second one.

## What landed

- The completing settlement's draft carries one leave award per receiving Agent for Realities #01–#05 (`leaves`, additive): with an eligible hero the choice is leave-or-Drop (Drop rolled only when answered); with none the Drop is forced and pre-rolled. Commit refuses unanswered choices (`leave_pending`); the leave applies at commit (cell emptied, hero appended to its tier deck) and is recorded on the settlement and payment details so undo restores cell and deck exactly. Reality 04 completes at Tier B; #05/#06 lines exist in data but Reality 05 is unimplemented in this build, and pre-ticket-21 Reality completions back-pay their Drop without a choice.
- Aftermath UI: per-Agent hero press-cards (name, document cell, art) plus the Drop button, behind the same exit guard as influence choices; `canCommitByCompensation` also requires leaves answered.
- Tests at settlement/page-model/element seams. Run by the integrator: settlement+achievements 65/65, aftermath suites 26/26 on the merged state.
