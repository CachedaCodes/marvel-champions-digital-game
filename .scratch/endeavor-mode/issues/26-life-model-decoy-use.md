# 26: Using a Life Model Decoy during an Encounter

**What to build:** The in-Encounter half of Life Model Decoy access (ticket 20): once per Encounter, an Agent calls the LMD replacement — the deployed hero retreats safely, the LMD fights on at +5 HP / −5 threat (advanced +7/−7), and a loss by LMD still earns its influence checkbox.

**Blocked by:** 25 (the proven mechanism); access and Advanced state come from 20 through it.

**Status:** resolved (2026-12-13)

- [x] Build the activation on the route ticket 25 proved, without editing the engine or content packages.
- [x] Once per Encounter per Agent, at a legal moment the mechanism allows: choose the replaced hero and the LMD's form (+HP to that hero, or −threat on one scheme), at standard or advanced values per the Agent's access.
- [x] The Encounter settles with its real outcome. On a team **win**, a calling Agent is treated as replaced: the Loss Rewards (loss-row XP/Loot for the row's difficulty) and the loss Tech lifecycle for that Encounter instead of the win rewards, while the Drop Zone's influence slot still marks for both Agents and the caller still receives their influence award; the other Agent settles normally. On a team **loss**, settlement is an ordinary loss for both, call or not. (Owner decision, 2026-12-13; supersedes this bullet's earlier loss-plus-influence reading.)
- [x] The call, its form and its values are recorded with the Encounter's own log, so its settlement replays identically: per-seat `lmdCall` campaign writes in the game, `lmdCalls` on the Settlement draft and the settle event.
- [x] Achievements that read "Use a Life Model Decoy" / "Use an Advanced LMD and Win" (ticket 21) complete from this record. The record ticket 21 reads is in place (`lmdCalls` per Agent on the draft and the settle detail, values `heal-5`/`threat-5`/`heal-7`/`threat-7`, beside the real outcome); the achievement lines themselves are ticket 21's to build.

## Settled decisions

- The effect is printed (p. 11): "Once per encounter, each agent may call for a LMD replacement": +5 HP for their hero (+7 advanced) or −5 threat on any scheme (−7 advanced). "If the LMD wins, the replaced hero gains the Loss Rewards but can still gain an influence checkbox."
- Access vs use: ticket 20 grants access (rank 05, Advanced on second arrival, replacing standard); this ticket spends it. The settlement today distinguishes outcome from influence marking only for wins — the LMD loss is the first mixed outcome and is modelled in Endeavor settlement rules, not by bending the win path.
- Mechanism: whatever ticket 25 proved; if the spike refutes every route that respects the no-engine/no-content rule, this ticket does not start until the owner reopens that decision.
- Mixed outcome (owner, 2026-12-13, confirming ticket 25's recommended reading of the printed quote): the Encounter settles with its real outcome; a caller on a **won** Encounter is paid as a loss (loss row + Tech lifecycle, no DZ/modular win rows) yet still receives the influence award, and the other Agent is paid normally. A **lost** Encounter is an ordinary loss for both — no influence — call or not. Per-Agent treatment is recorded in the settlement detail so replay and undo stay exact.
- "Replacement" is settlement treatment, not an in-play swap (ticket 25): the identity instance does not move; the hero fights on under the LMD's name and only the recorded call changes what settlement pays. The call is a generic Action in the player window, heal your own identity or remove threat from any one scheme, once per Encounter by the discard cost.

## Implemented (on ticket 25's route, no engine/content edit)

- Data (`@mc/endeavor`): the synthetic card record, ids and Advanced face name in `data/lmd.ts`, with the `LmdCall` record type; absent from `PLAYABLE_CARDS`.
- Scripting (`@mc/cards`): `endeavor/life-model-decoy.ts` — one `discardThis` Action per face (5/5 front, 7/7 Advanced), each branch recording `lmdCall` per seat; exported for client assembly and registered nowhere global.
- Launch: `lmdAccessOf` grants the copy into the seat at `launchEncounter` (Advanced via `grantFaces`), judged by validating the seat-shaped deck; the stored run deck never holds it.
- Client: `sessionConfigOf` attaches the synthesized pack (endeavor record + cards abilities) only when a seat carries the copy, surviving both hosts and resume; game over derives `lmdCalls` from the finished game's `campaignWrites`.
- Settlement: `SettleRequest.lmdCalls` → per-Agent loss treatment on a win (loss row, Tech offer and streak for the caller; influence for both), ordinary loss on a loss; calls recorded on the draft, the settle detail and the void line, so undo restores the mixed settlement exactly.
