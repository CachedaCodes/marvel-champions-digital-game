# 19: Research and Development (R&D) asset bundles

**What to build:** The Helicarrier's R&D action: for 750 XP, an Agent chooses an unlocked Aspect, rolls a D6 and receives the printed bundle of that Aspect from the Supply.

**Blocked by:** None (can start immediately).

**Status:** resolved (2026-12-13)

- [x] R&D costs 750 XP, paid before the roll; the D6 is drawn from the run's stream and recorded in the roll log.
- [x] The bundle by face, all of the chosen Aspect: 1–2 → 3× Tier-B, 3–4 → 1× Tier-B + 1× Tier-A, 5–6 → 1× Tier-S.
- [x] The Aspect is chosen from the Agent's **unlocked** Aspects only (basic, starting or learned).
- [x] Cards are drawn sequentially from the Supply buckets of that Aspect and Tier, decrementing supply, and enter the buyer's Inventory.
- [x] Per card, an empty bucket falls back one tier within the Aspect (S→A→B); below B the card pays 100 XP compensation instead (the loot cascade).
- [x] No per-visit or per-Agent limit (none is printed); available exactly when the other Helicarrier actions are (between Encounters, no pending Settlement draft, no debrief owed).
- [x] The purchase, roll face and granted cards are recorded as a run event, so the Assets checklist (ticket 21) can replay them as grants.
- [x] Refusal when the Agent cannot pay names the package's own words, like Buy's.

## Settled decisions

- Cost and bundle table are printed (rulebook p. 10); the display summary agrees ("R&D: 750 XP. Receive a bundle of assets").
- Aspect gate (owner, 2026-12-13): unlocked only. Loot grants locked-Aspect cards, but R&D is a purchase like Buy, and purchases refuse locked Aspects; the printed sentence names no restriction, so this is recorded as the owner's reading.
- Source (owner, 2026-12-13): the Supply, decrementing buckets. The printed paragraph does not say; free copies outside the pool were rejected because they would break the printed supply limits (p. 14).
- Exhaustion (owner, 2026-12-13): per-card downward fallback, then XP compensation; the all-or-nothing refund was rejected because the paid roll should always pay its value.
- No new stored fields expected (XP and Supply already exist; the grant is a history event). If the record shape forces a schema change, raise it in the ticket before choosing it (schema bumps delete existing runs).

## What landed

- Rules: `researchCheck`/`buyResearchBundle` — 750 XP paid before the D6 (recorded as `research-and-development:bundle` plus per-card draw rolls), unlocked-Aspect gate, sequential Supply draws with per-card S→A→B fallback then 100 XP compensation, cards into the buyer's Inventory, one `research-and-development` run event carrying aspect/cost/face/cards/compensation for ticket 21's replay.
- Hub: Research and Development section mirroring Learn (per-Agent unlocked-Aspect offers dimmed by the package's own refusal, confirmation prompt, stale-press guard on the screen), hidden under the same gates as Learn; run-log labels added. Schema stays 8 (additive event kind only).
- Tests at rules/page-model/screen/element seams. Run by the integrator: research 16/16; hub suites green after the integrator's central stale-expectation fixes.
