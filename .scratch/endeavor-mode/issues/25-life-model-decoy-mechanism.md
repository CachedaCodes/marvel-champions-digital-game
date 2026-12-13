# 25: Spike — how a Life Model Decoy replacement triggers inside an Encounter

**What to build:** A decision, not a feature: prove (or refute) that an once-per-Encounter LMD replacement can trigger inside a real game without editing the engine or content packages, by prototyping the most promising route end to end in miniature.

**Blocked by:** 20 (access and Advanced state exist to trigger from).

**Status:** resolved (2026-12-13) — route proven by prototype on branch `t25-lmd-spike` (not merged; ticket 26 builds production on it).

- [x] Evaluate the candidate mechanisms against the fork's hard rule (no `packages/engine` or `packages/content` edits; design §11/D2): the SHIELD Tech precedent in the campaign-card machinery first, then Endeavor-registered campaign content, then anything else the codebase offers.
- [x] Prototype the best route far enough to prove an in-game, once-per-Encounter, per-Agent activation with a choice of effect (+HP to a hero, or −threat on a scheme) can fire in a real Encounter and be recorded in its log.
- [x] Record the decision in this ticket: the mechanism chosen and why, or the exact wall hit — which engine/content capability is missing — so the owner can reopen D2 knowingly if it comes to that.
- [x] No production behaviour ships from the spike; ticket 26 builds the real thing on the proven route.

## Settled decisions

- Why a spike exists at all: the LMD is a printed Endeavor invention, not a shipped Marvel Champions card, so no existing ability script covers it; and the fork forbids the two packages where a new in-game verb would naturally live.
- The SHIELD Tech cards are the precedent to beat: Endeavor already ships campaign cards whose in-Encounter lives are handled without engine edits, so the question is whether the LMD's _activated, optional, once-per-Encounter_ shape fits the same machinery.
- Success criterion is a running miniature, not an essay: the activation fires in a real Encounter, with its choice, once per Agent, and lands in the game log.

## Answer

**Decision: a route exists with no `packages/engine` or `packages/content` edit.** A synthetic
campaign card (Setup + Permanent, dash cost) carrying one generic Action per face, registered for the
Encounter through the client's existing pack seam, activated once per Encounter because its cost discards
it, and recorded for settlement through `recordInCampaignLog` into the finished game's `campaignWrites`.
Prototype: `packages/cards/src/endeavor/lmd-spike.ts` + `lmd-spike.test.ts` (commit `c3e6bdd8e`, spike-only,
registered nowhere). Typecheck (`@mc/cards`) and oxlint/oxfmt pass; the spike tests were **not** executed
by the spike (the main agent runs them and reports back).

### The mechanism, end to end

1. **Card data (synthetic, pack-carried).** One `UpgradeCard` — Basic, `setup` + `permanent`, dash cost,
   `deckLimit: 1`, campaign-specific — whose flip side is the Advanced face. This is the SHIELD Tech data
   shape verbatim (`packages/content/src/data/sm/cards.ts:4547` for 27183a; the spike's record is
   `lmd-spike.ts`). It cannot enter `PLAYABLE_CARDS`: that pool is fixed content
   (`packages/client/src/content/pool-cards.ts:13`) and the scenario builders hardcode it
   (`packages/cards/src/playable/index.ts`, `cards: PLAYABLE_CARDS` throughout). It rides instead as
   plain-data pack content (`PackRuntime.cards`/`abilities`,
   `packages/client/src/packs/pack-runtime.ts:24`), which the host folds into the game's pool and deps
   (`poolViewOfPacks`, `packages/client/src/content/pool.ts:297`; `session-core.ts:324` widens
   `setup.cards`, `:422` merges deps). A synthesized pack needs no loader validation; the merges throw
   only on a duplicate card id or shadowed ability (`packages/mod-sdk/src/game.ts:13,31`).
2. **Registration point.** The Endeavor `SessionConfig` carries `campaign`, and `withLoadedPacks` keeps a
   campaign config's packs exactly as handed over (`packages/client/src/packs/game-packs.ts:27`), through
   both hosts (`local-host.ts:41`, `worker-host.ts:58`) and across resume (packs ride the stored config).
   So `sessionConfigOf` (`packages/client/src/scenes/endeavor/map/session.ts:13`) attaching the synthesized
   LMD pack when a seat carries the card survives the production start path untouched. The abilities are
   **not** merged into `PLAYABLE_ABILITIES` — that would script them into every ordinary game.
3. **Launch grant (the Tech seat shape).** At `launchEncounter`, each Agent with `lmdAccessOf(run, agent)`
   (`packages/endeavor/src/rules/clearance.ts:158`, derived from claim events) gets the card in the seat
   deck, in `grantedCardIds`, and — advanced only — a `grantFaces` entry naming the flip side, exactly as
   `seatOf` grants a held Tech card and its Enhanced face (`packages/endeavor/src/rules/launch.ts:249`).
   Setup then puts the permanent into play attached to its owner's identity, as every Tech card enters
   (`shield-tech.test.ts:72`; no `attachesTo` ⇒ own identity). Being permanent, it never counts toward
   40–50 (`packages/endeavor/src/rules/deck.ts:94`, RRG v1.8 p. 49).
4. **Activation.** One generic `action` per face (either form, in the player window — the Iliad's shape,
   `packages/cards/src/wave9/aos/maria-hill/support-upgrades-allies.ts:77`): cost `discardThis`, then
   `chooseOne` of `heal(N, yourIdentity)` or `removeThreatFromAScheme(N)`. The discard **is** the
   once-per-Encounter enforcement: `AbilityLimit.period` is only `"turn" | "phase" | "round"`
   (`packages/engine/src/abilities.ts:4333`), so no printed limit can say "once per game", while a Setup
   permanent discarded mid-game cannot re-enter (Setup resolves only at setup; a dash cost cannot be paid
   to replay it — the same consumption Maria Hill's printed LMD uses, `support-upgrades-allies.ts:90`).
5. **Recording (the settlement seam).** Each branch also resolves
   `recordInCampaignLog("lmdCall", logOption("heal-5" | "threat-5" | "heal-7" | "threat-7"), { seat: you })`
   (`packages/cards/src/dsl/effects.ts:4377`; valid on an ordinary ability, `dsl/campaign.test.ts:110`).
   The write accumulates in `GameState.campaignWrites` whatever the outcome
   (`packages/engine/src/spec.ts:6750`) as a per-seat `LogWrite` (`seatNumber`, `packages/engine/src/campaign.ts:599`),
   and the finished `GameState` is exactly what game over already reads facts from
   (`packages/client/src/scenes/game-over.ts:963`). Ticket 26 extends that facts read with
   `lmdCalls: Record<AgentId, "heal-5" | … | null>` (seatNumber 1→A1, 2→A2, `launch.ts:258`) on
   `SettleRequest` — no summary-version bump, no UI state. The `abilityResolved` event
   (`packages/engine/src/events.ts:2034`, carrying `controllerId`) is in the record as a cross-check.
6. **Values by tier.** Front face 5/5, Advanced face 7/7 hardcoded per face (Tech's a/b ability-id
   convention), the face chosen by `grantFaces` at launch from ticket 20's derived access — advanced
   replaces standard, never beside it. No log-value arithmetic needed.

### SHIELD Tech precedent, traced (why this route and not another)

- **Data:** real content cards 27182a–27189a, Basic/permanent/Setup/`specificTo: campaign shield_tech`
  (`sm/cards.ts:4506`). **Abilities:** `packages/cards/src/wave5/sm/campaign/shield-tech.ts`, merged via
  `wave5/sm/pack.ts:38` into the playable registry. **Acquisition:** SM's campaign grants the copy and
  later its Enhanced face (`packages/cards/src/campaigns/sm.ts:467,603`); Endeavor's analogue is its own
  lifecycle (`packages/endeavor/src/rules/tech.ts`: take/keep/enhance/swap on the loss draft).
- **Deck/seat:** `deckOf` appends the held card (`deck.ts:81`), validation exempts it as owned/campaign
  (`deck.ts:156,177`), `seatOf` grants it with `grantFaces` when Enhanced (`launch.ts:249`), and
  `instructions` stays empty — the grant rides the seats, not campaign instructions (`launch.ts:537`;
  design §5.2 agrees).
- **Settlement detection today:** Tech outcomes are **not** read from the game log at all — the draft's
  outcome drives them (win returns the card, `settlement.ts:860`; loss applies `chooseTech` decisions,
  `rules/tech.ts:124`). The LMD call is the first Endeavor fact that happens _inside_ the game, which is
  why it needs the `campaignWrites` read above rather than a draft field alone. The draft is still where
  the call must be recorded once read (like `techBefore`/`influence` on the settle event,
  `settlement.ts:881`), so undo and achievements derive from it.

### Routes rejected, with the wall each hits

- **Graft a new ability onto a printed card in `PLAYABLE_ABILITIES`** (e.g. Maria Hill's LMD 50010): the
  printed 50010 is a cost-2 hero-specific upgrade with a different interrupt
  (`packages/content/src/data/aos/cards.ts:244`); the graft would need a `campaignLog` gate
  (`packages/engine/src/spec.ts:2122` exists) to stay inert in ordinary games, would show unprinted text
  on a real card face, must be drawn and paid for before it exists, and its `aspect: hero:50001a` fights
  the Endeavor deck grant. Rejected: the pack route needs no gate because the card is absent until
  Endeavor attaches it.
- **Campaign instructions as the activation:** `inGame` instructions resolve only at five setup windows
  (`CampaignWindow`, `packages/engine/src/campaign.ts:314`) — there is no mid-game window to offer a
  "may call" choice. Instructions can put a card into play at setup, but that still needs the card and
  its ability, i.e. this route with extra hand-authored `EffectSpec`s and no benefit over the seat grant.
- **UI-only or client-side state:** settlement would trust a flag the replay cannot reproduce; the
  instructions forbid it and the campaign-write machinery makes it unnecessary.
- **Identity swap ("the LMD takes the hero's place" literally):** `swapIdentity` requires a
  `progressingIdentity` set aside at setup (`spec.ts:6127`) — the LMD has no identity card, stats, or
  progression, and inventing one is content work for an unprinted object.

### Pinned LMD semantics (what the mechanism assumes; ticket 26 must confirm the two flagged items)

- **"Replacement" is settlement treatment, not an in-play swap.** The identity instance, damage dial,
  form, counters and attachments do not move; there is no exhaust/flip cost in the quoted text and no
  second identity to swap to. The hero keeps fighting under the LMD's name, and only the recorded call
  changes what settlement pays.
- **Window:** a generic Action (either form) in the player window is the widest legal moment and the
  spike's choice. If the owner reads "the LMD fights on" as hero-form-only, that is a one-word change to
  `heroAction`; no printed trigger (interrupt/response) is named in the quoted text.
- **Effects:** heal your **own** identity by N (capped by the dial as every heal is) or remove N threat
  from **any one scheme** (a removal, not a thwart — no exhaust, no crisis gate). "Choose the replaced
  hero" (ticket 26) is read as the calling Agent's own deployed hero, per "+5 HP for **their** hero".
- **Once per Encounter per Agent:** the discard cost, per seat copy. Residual edge: an effect that
  returned the discarded copy to play could re-enable it; nothing in the card does, and Setup cannot
  re-fire mid-game.
- **⚠ Flagged conflict — the mixed outcome.** Ticket 26's third bullet says a **loss** after the call
  still marks the influence slot, but its own Settled-decisions quote says: "**If the LMD wins**, the
  replaced hero gains the Loss Rewards but can still gain an influence checkbox." These are different
  rules. The mechanism is neutral: the recorded per-Agent call supports either. Recommended reading
  (printed quote governs): a called Agent whose team **wins** is paid as a loss (loss row + Tech
  lifecycle, no DZ/modular win rows) yet still receives the influence award (`awardForWin` is already
  per-Agent, `settlement.ts:424`); the other Agent is paid normally. If the bullet's reading is the
  owner's, the same field drives "loss + influence" instead. **Ticket 26 must not start settlement
  work until the owner confirms which sentence governs** — and whether the Tech lifecycle follows the
  loss payment in the win case. (The full p. 11 paragraph is not in this repo; only ticket 26's quote.)
- **Achievements:** the draft-stored call (form + tier value, per Agent) is the record "Use a Life Model
  Decoy" / "Use an Advanced LMD and Win" derive from (tickets 21, 26).

### What ticket 26 builds first (in order)

1. **Owner confirmation** of the mixed-outcome paragraph above (win-pays-loss + influence, vs loss +
   influence) and of the Action form (generic vs hero-only).
2. `@mc/endeavor` data: the card record, ids and Advanced face name (the content role, mirroring 27183a),
   exported for the client. `@mc/cards`: the production abilities module (spike's, unregistered in
   `PLAYABLE_ABILITIES`), exported as a bundle for client assembly.
3. Launch seam: `lmdAccessOf` at `launchEncounter` grants the copy into the seat (+ `grantFaces` when
   advanced), and `launchCheck`'s second opinion validates the **seat-shaped** deck (aggregate
   `seat.deck` into `DeckContents`) — today `engineDeckProblems` validates `agent.deck`
   (`launch.ts:283`), which a launch-only grant would diverge from. Recommended: launch-only grant (access
   is derived, not owned; `deckOf`/deck screen/schema unchanged) over storing a flag on the Agent or
   changing `deckOf(agent)`'s signature (`deck.ts:70` — access needs the run, the agent alone cannot
   derive it). The map screen passes the extended pool (`launchEncounter`'s existing pool parameter,
   `launch.ts:490`).
4. Client assembly: `sessionConfigOf` attaches the synthesized pack when a seat carries the LMD id;
   game over derives `lmdCalls` from `state.campaignWrites`; verify the synthetic card's name/text/art
   resolve on the table (no art asset exists — the spike record omits `images`; this is the main visual
   unknown).
5. Settlement: `SettleRequest.lmdCalls` → draft records the calls → the confirmed mixed-outcome branch →
   commit/undo alongside the Tech lifecycle (`settlement.ts:860`).

### Open risks carried to ticket 26

- Spike tests are written but **unrun** (main agent executes): picker prompt kinds, campaign-seat
  validation at `createGame`, and flipped-face ability lookup are all precedent-backed (Tech tests) but
  unproven for this card until run.
- `specificTo: campaign` with an `endeavor_lmd` set id that has no encounter-set record: the seat
  validator reads the id off granted cards (`launch.ts:277`), but ticket 26 should prove the launch
  second opinion accepts it (or drop `specificTo` — the card's absence from every ordinary pool already
  closes ordinary deckbuilding).
- Table rendering/hover for a synthesized card with no art (item 4 above).
- Online rooms are out of scope (D4: local two-Agent sessions); the pack rides `SessionConfig` for local
  play and resume, which is all Endeavor launches today.

### Spike fix: id shapes, `specificTo`, and art (main agent's run + follow-up checks)

The first run failed at module load: `x.endeavor.lmd.action: not a <cardCode>.<slug> ability id`. The
validator is `ABILITY_ID = /^\d{5}[a-z]?\.[a-z0-9-]+$/` in `packages/cards/src/dsl/validate.ts:2407`, applied
by `defineAbilities` on import (`validate.ts:2426`). The spike now uses code **`99701`** — verified unused by
every real card and every test fixture in `packages/` (`99001`/`99002` are the fixtures' codes) — with the
Tech a/b face convention: card `99701a`, abilities `99701a.lmd-action` / `99701b.lmd-advanced-action`. The
pack-loader shape (`x.<pack>.<number>.<slug>`, `packages/mod-sdk/src/define.ts:5`) cannot be used here: it is
authored through the mod SDK, which imports `@mc/cards` (`define.ts:1`), never the reverse. The card id
itself needs only to be non-empty (`validateCard`, `packages/content/src/schema/validation.ts:356`; `cardId()`
is an unchecked cast, `schema/ids.ts:22`) and unique in the merged pool (`cardPoolWithPacks`). One caveat for
ticket 26: this numeric shape is correct **because** the route synthesizes the pack in client code and
bypasses the pack loader; if ticket 26 instead shipped an installable pack JSON, the loader would require
`x.<pack>.<number>` card codes and `x.…` ability ids (`packages/mod-sdk/src/validate.ts:197,282`) and the
abilities would move to `definePackAbilities`.

Two flagged risks are now settled from the code, and ticket 26's work shrinks accordingly:

- **`specificTo: campaign` needs no encounter-set record.** The deck validator only checks the id string
  against the campaign's set ids (`packages/engine/src/deck.ts:894`), and setup derives those ids from the
  granted cards themselves (`campaignDeckContextOf`, `packages/engine/src/setup.ts:130` — the engine never
  names a box); Endeavor's launch second opinion mirrors that derivation (`launch.ts:277`). The spike test
  now proves all three arms (standalone → `campaign_card`, ungranted → `campaign_card_not_granted`, granted
  once → legal), mirroring `sm-campaign-cards-availability.test.ts`. No set stub.
- **No art is a designed path, not a crash.** `artFor` resolves through optional chains, so a card with no
  `images` yields no source (`packages/client/src/art/art-source.ts:385`); the baked face spec's null-art
  form is the "plain parchment window" (`packages/client/src/art/card-face.ts:47`), and table tiles fall
  back to parchment plus the card's wrapped name (`packages/client/src/scenes/board/hand.ts:453`). Pack
  fixture cards already ship with no `images` field. Ticket 26 needs only screenshot verification of the
  in-play face and hover (hover text comes from the record), not an art asset.

No other conclusion changes.
