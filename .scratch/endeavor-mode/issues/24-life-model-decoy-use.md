# 24: Using a Life Model Decoy during an Encounter

**What to build:** The in-Encounter half of Life Model Decoy access (ticket 20): once per Encounter, an Agent calls the
LMD replacement — the deployed hero retreats safely, the LMD fights on at +5 HP / −5 threat (advanced +7/−7), and a loss
by LMD still earns its influence checkbox.

**Blocked by:** ticket 20 (access and Advanced state).

**Status:** open

- [ ] Find the mechanism without editing `packages/engine` or `packages/content` (design §11/D2): the SHIELD Tech precedent in the campaign-card machinery of `@mc/cards` and the client registration is the first place to look. If every honest route needs an engine change, stop and bring the decision back — it is a reopening, not a detail to absorb.
- [ ] Once per Encounter per Agent, at a legal moment the mechanism allows: choose the replaced hero and the LMD's form (+HP to that hero, or −threat on one scheme), at standard or advanced values per the Agent's access.
- [ ] A loss after the call pays the Loss Rewards (and the Tech lifecycle) exactly like any loss, **and** still marks the won Drop Zone's influence slot with its award, as printed.
- [ ] The call, its form and its values are recorded with the Encounter's own log, so its settlement replays identically.
- [ ] Achievements that read "Use a Life Model Decoy" / "Use an Advanced LMD and Win" (ticket 21) complete from this record.

## Plan

| Question                 | Source                       | Decision                                                                                                                                                                                                                                                                                                                |
| ------------------------ | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The effect               | rulebook v2.2, printed p. 11 | "Once per encounter, each agent may call for a LMD replacement": +5 HP for their hero (+7 advanced) or −5 threat on any scheme (−7 advanced). "If the LMD wins, the replaced hero gains the Loss Rewards but can still gain an influence checkbox."                                                                     |
| Access vs use            | tickets 20, 21               | Ticket 20 grants access (rank 05, Advanced on second arrival); this ticket spends it. The settlement already distinguishes outcome from influence marking only for wins today — the LMD loss is the first mixed outcome and must be modelled in `@mc/endeavor` settlement rules, not by bending the win path.           |
| Mechanism                | design §11 (D2)              | Unknown until spiked. The fork's rule is absolute: no `packages/engine` or `packages/content` edits to make Endeavor work. Endeavor-specific campaign cards have lived in `@mc/cards` registrations before; whether an activated once-per-encounter replacement fits that machinery is this ticket's first deliverable. |
| Where is the state kept? | —                            | Access is derived in ticket 20; the call itself is an in-game record, like Tech flips. No run-schema change expected.                                                                                                                                                                                                   |

## What landed

(Filled when the ticket is resolved.)
