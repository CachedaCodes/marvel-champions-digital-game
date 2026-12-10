# 09: Give Endeavor the training manual's look

**What to build:** The Endeavor screens were flat columns of text: the hub in particular read as a form. The rulebook the
mode comes from (`MC Endeavor\Endeavor Rulebook 2_2 (1).pdf`, rendered page by page for reading) prints a design system,
not only rules — a blue duotone band with a halftone screen, cream paper panels, amber ribbons for section names, character
art bleeding off the panel edge, chevron bullets and the agency seal. This ticket takes that system onto the screens,
starting with the hub.

**Blocked by:** none (presentation only; no rule and no run schema changes).

**Status:** resolved (points 1-3; 4-7 recorded, not built)

- [x] The page carries the manual's band: the blue duotone with its halftone screen, the run's name on an amber ribbon, the agency seal drawn in the band's ink, and a `Reality 01 · Earth-616` stamp.
- [x] Each Agent is a dossier plate: the hero's **large** artwork (not the roster tile) cropped toward the face, the Agent badge, the Aspect chip, the XP plate on amber and the deck plate on paper.
- [x] Each shop space is a tier ribbon (the letter big, the word small, the price on ink) over the offered card, or over a stamped well that says the space's state; a space that rolled its 6 shows the die face.
- [x] Section names are ribbons ("Agents", "Helicarrier shop", "Encounter to settle"), as the manual prints them.
- [x] Every one of these is presentation: no rule, no roll, no run schema, and no new colour — the amber is `--mc-fill-caution`, the band is ink to `--mc-fill-cost`, the halftone is the paper token under opacity.
- [ ] (_Open, point 4_) Encounter art on the settlement banner (`art/scenarios/<id>/villain.<ext>`) and the loss art on the debrief (`art/outcomes/defeat.avif`).
- [ ] (_Open, point 5_) The paper grain and halftone as a shared Endeavor surface, so the other four screens inherit it.
- [ ] (_Open, point 6_) XP, Assets and Clearance as a resource strip (`mc-stat-tile`) instead of one line of text.
- [ ] (_Open, point 7_) The same treatment on the map, HERO, deck and Aftermath screens.

## Plan

_Decided with the owner on 2026-12-10: apply points 1-3 of the proposal (Agent plates, the Helicarrier band, the shop
plates), and leave 4-7 as their own work._

### What the manual gives, and where it lands

| Manual                                     | Screen                                                                                             |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Blue duotone border, halftone screen       | `.band` in the hub page (gradient ink to cost, paper dots at 0.14)                                 |
| Amber ribbon with the name cut into it     | `.run-name`, `.agents-heading`, `.shop-heading`, `.settlement-heading`                             |
| S.H.I.E.L.D. crest                         | inline SVG in the band — no asset, no art pipeline change, decorative (`aria-hidden`)              |
| Tier boxes: the letter big, the word small | `.space-head`: `.tier-letter` + `.tier-word`, with the full "Tier B" as the heading's `aria-label` |
| Character art bleeding off the paper       | `.portrait`: 46% of an Agent plate, the hero's large picture cropped to the face                   |
| Stamps and crosses for what is spent       | `.well .stamp` (sold, empty, unrestocked) and the die face for a rolled 6                          |

### Decisions

- **The hero's large artwork, not the roster tile.** `heroPictureOf(identity, leases, "large")`: the plate is character
  art, and the roster copy was built for a few-hundred-pixel tile.
- **The Reality is derived, not stored.** `worldLabelOf` reads the first cell the first Agent still owes (`progressOf`) and
  names its row in `REALITIES`, which is where a run that has played nothing lands: Reality 01, Earth-616. Both documents
  are written by the same settlements, so the two Agents agree on the Reality even when their recruits differ.
- **A space's state is its stamp.** The state words left `.offer-name` for the well (so they are still read, once, and are
  not repeated beside a stamped card); a rolled 6 keeps its words beside the die face, because it still asks something.
- **No new colour, no new asset.** The band is `--mc-fill-ink` to `--mc-fill-cost` with the halftone as `--mc-fill-paper`
  under opacity; the seal is drawn in `currentColor`; the stamp is the red text token. Nothing enters `art/`, so the art
  pipeline is untouched.
- **Widths.** The content column went 900 → 1280 px so the band and the plates agree, and a `max-height: 820px` rule gives
  the band and the plates back some height on a laptop, where the shop's Buy would otherwise sit below the fold.

### What it costs and what it must not break

Presentation only: the page's stops, events, refusals and dialogs are unchanged, so the hub's screen tests and the
settlement journey hold. The touched suites (hub view, hub scene, page model) and the client typecheck are the gate.
