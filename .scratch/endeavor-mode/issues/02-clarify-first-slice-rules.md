# 02: Clarify first-slice deck and loss rules

**What to build:** Resolve the open Endeavor rule questions that would otherwise force later slices to invent behavior for Agent deck editing and loss rewards.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Check the Endeavor rulebook v2.2 and the owner's transcribed notes for the deck-size rule that applies when an Agent adds Assets to their deck.
- [x] Determine whether an Agent may equip an Asset whose Aspect is not unlocked, separately from whether the Agent may buy it.
- [x] Determine whether SHIELD Tech after a loss is part of the first playable slice or explicitly deferred.
- [x] Record the source-backed decision for each question in the Endeavor spec; if the source is ambiguous, record the required owner decision instead of guessing.
- [x] Do not change the base game's deck-size rules or add engine/content changes as a shortcut.

## Plan

_Decisions settled with the owner on 2026-12-08. This ticket is documentation only: it records the rules and the
seams later tickets must honour. No code, and nothing in `packages/engine` or `packages/content`, changes here._

### Evidence

Printed page numbers are the rulebook's own. The PDF page is one higher up to printed page 9; printed page 9 is split
across two PDF pages (9A and 9B), so from printed page 10 on the PDF page is two higher. Base-game rules come from
RRG v1.8 Appendix I, p. 49.

| Question                                          | Source                 | Wording                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Page  |
| ------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| Is an Agent's deck 40 cards, or 40–50?            | Endeavor rulebook v2.2 | "Combine their hero deck with your chosen starter deck to form your 40 card starting deck."                                                                                                                                                                                                                                                                                                                                                                                                                                           | p. 3  |
| Do Assets go into the deck at all?                | Endeavor rulebook v2.2 | "All rewards gained are now available to be used in the agents deck, sold, traded, or added to their inventory."                                                                                                                                                                                                                                                                                                                                                                                                                      | p. 5  |
| May the deck grow past the starter 40?            | RRG v1.8, Appendix I   | "A player's deck consists of a minimum of 40 cards and a maximum of 50 cards. The identity card and any cards with the permanent keyword are not counted as part of this number."                                                                                                                                                                                                                                                                                                                                                     | p. 49 |
| What else must an Agent's deck satisfy?           | RRG v1.8, Appendix I   | "A player's deck must include each of the identityspecific cards associated with their chosen identity card. The exact quantity…"; "A player may choose exactly one aspect…"; "No more than three copies (by title) of each nonunique card may be included in the deck."                                                                                                                                                                                                                                                              | p. 49 |
| Are Aspects unlocked per Agent?                   | Endeavor rulebook v2.2 | "To individually unlock either Justice or Leadership aspect, agents must spend 2500 XP each."                                                                                                                                                                                                                                                                                                                                                                                                                                         | p. 10 |
| Do locked-Aspect cards ever belong in a deck?     | Endeavor rulebook v2.2 | "Q: Do I need to have all aspects unlocked when playing as Gamora, Adam Warlock, or Spider-Woman? A: No. These 3 heroes are allowed to use locked aspect cards for deck-building."                                                                                                                                                                                                                                                                                                                                                    | p. 15 |
| Is SHIELD Tech a loss reward at every difficulty? | Endeavor rulebook v2.2 | "**Encounter Loss (+S.H.I.E.L.D. Tech Card):** Standard I: 150 XP, L-2 · Standard II: 200 XP, L-3 · Expert I: 250 XP, L-4 · Expert II+: 300 XP, L-5"                                                                                                                                                                                                                                                                                                                                                                                  | p. 6  |
| How does SHIELD Tech work?                        | Endeavor rulebook v2.2 | "Tech assets are obtainable only after losing an encounter. On the Tech display, add the 8x "S.H.I.E.L.D. Tech" cards. These are temporary assets that are returned after a victorious encounter." … "each agent may add one normal Tech asset to their deck for the upcoming encounter. If you lose a second time (consecutively), you may upgrade this asset to an Enhanced Tech asset by flipping it, or replacing it from the display for another." … "* There should never be more than 1 S.H.I.E.L.D. Tech asset in each deck." | p. 10 |
| What does the pool limit, already settled?        | Endeavor rulebook v2.2 | "No more than 3 of any card in the asset pool." / "Only one of each unique asset in the asset pool."                                                                                                                                                                                                                                                                                                                                                                                                                                  | p. 14 |

The owner's transcribed notes carry the same loss table and SHIELD Tech text. They say nothing about deck size or
Aspect gating, which is why the base-game RRG settles the first and the rulebook's own unlock rules settle the second.

### Decisions this ticket records

| Topic                           | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deck size                       | Endeavor decks are governed by RRG v1.8 Appendix I (p. 49), not by a new number: **40–50 cards**, identity and permanents excluded, identity set mandatory at its printed quantities, at most 3 copies of a title. The starter deck is 40 for a 15-card identity set (p. 3); Assets added later may take it to 50 and no further.                                                                                                                                       |
| Valkyrie's 16-card identity set | Valkyrie's starting deck is **41**, not 40. Her identity set prints 16 cards, the identity set is mandatory at its printed quantities (RRG v1.8 p. 49) and the package is a fixed 25, so forcing 40 would mean dropping an identity card — which the RRG forbids. 41 is legal inside 40–50, and no package card is cut to reach 40.                                                                                                                                     |
| Assets may be deck cards        | The rulebook says rewards are "available to be used in the agents deck, sold, traded, or added to their inventory" (p. 5): an Asset in the deck counts toward 40–50, and one that is not sits in the Agent's inventory. Since they count, an Agent may also remove owned starter cards down to the 40-card floor to make room; the identity set never leaves. That Assets and starter cards are interchangeable this way is the owner's reading, not a quoted sentence. |
| Aspect gating of deck-building  | A card may enter the deck only if its Aspect is Basic, one the Agent has unlocked, or one the hero's own deckbuilding rule allows. Buying stays gated by the Agent's unlocked Aspects — Basic is one of them from Suit-Up — as already specified. **This overturns the design document's "buy is gated, deck is not" assumption (§10.2).**                                                                                                                              |
| The three named heroes          | Gamora, Adam Warlock and Spider-Woman may include locked-Aspect cards that their own identity rule already allows (p. 15). The F.A.Q. waives Endeavor's unlock requirement, not the identity's printed rule, so the engine's own identity check stays in force.                                                                                                                                                                                                         |
| A locked-Aspect reward          | A looted card of an Aspect the Agent has not unlocked can be owned, sold or traded, but cannot enter a deck until that Aspect is unlocked (or the hero rule above admits it). A purchase already requires the unlocked Aspect, so a bought card is never in that position.                                                                                                                                                                                              |
| SHIELD Tech is in the slice     | Not deferred. Losing is a normal outcome of the first three DZs, and p. 6 lists the Tech card on every loss row.                                                                                                                                                                                                                                                                                                                                                        |
| SHIELD Tech lifecycle           | A shared eight-card Tech display. After a loss each Agent may take one normal Tech card into their deck for the next Encounter; a second consecutive loss may flip it to its Enhanced side or swap it from the display; a victory returns it; never more than one per deck (p. 10).                                                                                                                                                                                     |
| SHIELD Tech and deck size       | The Tech cards are permanent, so the RRG excludes them from the 40–50 count; a deck that is legal without them stays legal with one.                                                                                                                                                                                                                                                                                                                                    |

### Seams later tickets must use

- **Ticket 04 (buy and equip).** The module's own run-deck validator is the authority at the run level: 40–50 counted,
  identity set at printed quantities, ≤3 copies by title, owned cards only, and the Aspect gate above. The engine's
  `validateDeck` is _not_ the run-level judge, because it enforces a single aspect; it runs on the assembled seat in
  ticket 05 as a second opinion. Nothing about the base game's own deck rule changes.
- **Ticket 05 (launch).** The seat is identity plus the run's full deck. Deck cards whose Aspect is not the seat's chosen
  Aspect are declared as `grantedCardIds`, with `grantDeckSizes` entries `{ cardId, deckSize: "counted" }`
  (`packages/engine/src/campaign.ts`, `GrantDeckSize`; `packages/engine/src/deck.ts` skips granted copies in the aspect
  check at ~1176–1180 and counts them at ~770–784). So the aspect restriction is waived while the 40–50 range is still
  enforced — the opposite of the design document's original "exempt from size" plan. A held SHIELD Tech card is a grant
  with no `deckSize` rule (permanent ⇒ outside the count); the Enhanced side is passed through
  `grantFaces: [{ cardId, face: card.flipSide.name }]`, which setup applies as `flipped` (`setup-steps.ts` ~418–435).
  Granting the Tech card also makes `campaign/shield_tech` legal through `campaignDeckContextOf`, and because granted
  copies count toward the copy limit, two copies are refused by the engine as well as by the mode.
- **Ticket 07 (settlement).** The run, not the engine's campaign log, owns `{ cardId, enhanced }` per Agent: the Aftermath
  offers take/upgrade after a loss, a win emits the return line and removes the card, and the launch grant reads it.

### Steps

1. **`spec.md`** — extend story 6 (deck can hold owned Assets within 40–50, gated by unlocked Aspects) and story 40
   (the loss also offers a SHIELD Tech card); amend the "Give each Agent a 40-card starting deck" decision to state the
   range and that Assets count; add a **"Rules settled by ticket 02"** subsection carrying the evidence table and the
   decisions above, with the printed page numbers; replace the two Further Notes bullets that leave deck size/Aspect
   gating and the SHIELD Tech boundary open.
2. **`docs/endeavor-mode-design.md`** — rewrite the §5.2 "Deck legality is satisfied without touching the engine"
   paragraph (Assets are counted; the aspect waiver comes from grants with `deckSize: "counted"`); change the
   `instructions` row's "empty for the slice" to the SHIELD Tech grant; add the `deckSize` field to the §3.1 exemption
   bullet; split §5.6 into run-level validation (the module's) and seat-level validation (the engine's) and add the
   SHIELD Tech rule; resolve §10 items 1 and 2 into pointers at the spec section, renumbering the remainder.
3. **`docs/endeavor-glossary.md`** — extend the SHIELD Tech entry with the shared 8-card display, the one-per-deck cap
   and the fact that the card is permanent and so outside the deck-size count.
4. **Tickets 04 and 07** — replace the "decision from ticket 02 governs" pointers with the concrete rules, and add the
   range/identity/copy-limit line to 04.

### Verification

- Re-read the changed sections end to end looking for statements that now contradict the decisions, and grep the spec,
  the design document, the glossary and every ticket for the retired wording (`buy is gated, deck is not`,
  "exempt from the 40–50", "empty for the slice", the two Further Notes bullets, "decision from ticket 02").
- Confirm each recorded rule cites a printed page, and each page cited is the page the quote is on.
- Documentation only, so no test run. The engine facts the seams rely on are already covered by the engine's own tests.

### Explicitly not in this ticket

- Any code, test, or `packages/engine` / `packages/content` change. The seams above are named, not built. **Amended
  2026-12-08 at the owner's request:** one guard test was added to `packages/endeavor/src/run/suitUp.test.ts` pinning the
  sizes this ticket recorded (40 for every Tier-C hero, 41 for Valkyrie) and the refusal that makes 41 necessary. No
  production code changed.
- Implementing Aspect unlocking (a later milestone per the spec's Out of Scope), or the 2500 XP cost beyond recording it.
- R&D, selling into the pool, and trading; they only need to respect the gate recorded here.
- The Enhanced Tech's card-face presentation on the table; it is a setup flip the engine already supports.

## Comments

### 2026-12-08 — resolved (documentation only)

The five questions were settled with the owner in one sitting; the answers are the decisions table above. Nothing was
implemented: this ticket changed documents, and no file under `packages/` was touched.

**Recorded in**

- `.scratch/endeavor-mode/spec.md` — new "Rules settled by ticket 02" section with the quoted sources and printed page
  numbers; stories 5, 6 and 40 extended; the starting-deck decision now states the range, that Assets count, and the
  41-card case; the two Further Notes bullets that left deck size/Aspect gating and the SHIELD Tech boundary open are
  gone.
- `docs/endeavor-mode-design.md` — §3.1's exemption bullet now notes `deckSize: "counted"`; §5.2 hands the aspect waiver
  to grants that still count toward size, and its `instructions` row holds the Tech grant instead of "empty for the
  slice"; §5.6 splits run-level validation (the module's) from seat-level validation (the engine's), adds the Tech card
  and the 41-card case; the M2 milestone says "starting deck"; §10 items 1 and 2 resolved and the rest renumbered.
- `docs/endeavor-glossary.md` — the SHIELD Tech entry now carries the shared eight-card display, the one-per-deck cap and
  the permanence; a new **Starting deck** entry records 40 (41 for Valkyrie) and that the identity set is never cut. The
  new entry is beyond the plan's Step 3, which named only the SHIELD Tech entry; it was added because the 41-card case
  needs a term the other documents can point at.
- Tickets 04 and 07 — their ticket-02 pointers replaced with the concrete rules; 04 gained the range/identity/copy-limit
  and unlock-gate lines, and a line for removing starter cards to make room.

**Checked**

- Every recorded rule cites a printed page. The rulebook v2.2 PDF has no text layer, so each cited page was rendered to
  an image and read: printed pages 3, 5, 6, 10 and 15 all carry the quoted sentence, verbatim, including the
  "never be more than 1 S.H.I.E.L.D. Tech asset in each deck" line and the Gamora / Adam Warlock / Spider-Woman FAQ. The
  RRG v1.8 Appendix I quotes were read out of the PDF's text layer (printed p. 49 = PDF p. 50).
- The engine facts the seams rely on were re-read in the source: `GrantDeckSize` (`"exempt" | "maximumOnly" | "counted"`)
  and `grantDeckSizesOf` in `packages/engine/src/campaign.ts`; the aspect skip for granted copies and `countGrantedCopies`
  in `packages/engine/src/deck.ts`; `campaignDeckContextOf` deriving `campaignSetIds` from the granted cards'
  `specificTo.encounterSetId` in `packages/engine/src/setup.ts`; `grantFaces` applied as `flipped` in
  `packages/engine/src/setup-steps.ts`; and the eight SHIELD Tech cards — 27182a–27185a with their b faces — in
  `packages/content/src/data/sm/cards.ts`, each `aspect: "basic"`, `setup` + `permanent`, `deckLimit: 1`, with a
  `flipSide` and `specificTo` the `shield_tech` campaign set.
- Grepped the spec, design document, glossary and tickets for the retired wording; the only hits are this ticket's own
  instructions and the design document's deliberately qualified §3.1 sentence ("exempt … unless their grant says
  otherwise"), and no remaining claim contradicts the decisions.

**Corrected when the citations were re-verified**

- The page-offset note said "the PDF page is one higher, and PDF page 12 repeats printed page 10". That is wrong: printed
  page 9 is split across PDF pages 9A and 9B, so from printed page 10 on the offset is two, not one. Fixed, so a later
  ticket finds the pages.
- "Assets live in the deck (p. 5), not beside it" overstated the source, which says rewards are "available to be used in
  the agents deck, sold, traded, or added to their inventory". Reworded to "may be deck cards", with the inventory case
  stated.
- **Valkyrie's 41-card starting deck was not settled here**, though ticket 01 had already surfaced it. Recorded now: her
  identity set prints 16 cards, the identity set is mandatory at its printed quantities (RRG p. 49) and the package is a
  fixed 25, so 41 is the legal answer and no package card is cut to force 40. Story 5, the design document's §5.6 and M2,
  and the glossary all say so.

**Corrected in review**

- The decisions table said "a looted **or bought** card of an unlocked-out Aspect can be owned, sold or traded", which
  contradicts "buying stays gated by the unlocked Aspect" and ticket 04's own refusal. A bought card can never be in that
  position; the row now says looted, and says so.
- Story 6 said "only for Aspects that Agent has unlocked", which dropped Basic and the Gamora / Adam Warlock /
  Spider-Woman exceptions that decision 2 grants. It now names all three cases.
- The design document said "Assets are deck cards, so they count" — absolute, and at odds with the inventory case. It now
  says an Asset in the deck counts and one in the inventory does not.
- The "owner's reading, not a quoted sentence" flag on removing starter cards stopped at this ticket. It now appears in
  the spec's item 1 and the design document's §5.6 as well.
- The Basic case is spelled out: Basic is in `unlockedAspects` from Suit-Up (ticket 01), so a Basic offer is buyable and
  "gated by the unlocked Aspect" does not exclude it.
- The earlier wording claimed "§10 items 1–3 resolved"; only items 1 and 2 were, and item 3 (Heroic variants) is now item 1.
- The glossary's SHIELD Tech entry read as a contradiction ("one-shot … returned after winning" beside "Permanent"): the
  card is temporary in the campaign sense and `permanent` in game terms, and the entry now says both.

**Still open elsewhere, deliberately**

- The companion's `CONTEXT.md` states SHIELD Tech is Expert II/Heroic only. It is the companion's own note, not a spec
  input, and the rulebook's p. 6 loss table lists the Tech card at every difficulty. Left as-is.

**Test added at the owner's request**

A documentation ticket has no behaviour to run, so its rules were verified by reading the sources and the engine, not by
a test. The one executable claim it makes is the deck size, and the existing Suit-Up test only bounded it at 40–50. That
test now also pins the exact sizes — 40 for every Tier-C hero, 41 for Valkyrie — and asserts that cutting an identity card
to reach 40 is refused with `identity_set_mismatch`, which is the reason 41 is the answer. `@mc/endeavor`: 24 tests
green, typecheck, `oxlint` and `oxfmt` clean. The engine seams this ticket relies on were already covered before it:
`packages/engine/src/grant-deck-size.test.ts`, `grant-face-at-setup.test.ts` and `setup-grant-face.test.ts`.
