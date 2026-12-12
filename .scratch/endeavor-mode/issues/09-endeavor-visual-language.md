# 09: Give Endeavor the training manual's look

**What to build:** The Endeavor screens were flat columns of text: the hub in particular read as a form. The rulebook the
mode comes from (`MC Endeavor\Endeavor Rulebook 2_2 (1).pdf`, rendered page by page for reading) prints a design system,
not only rules — a blue duotone band with a halftone screen, cream paper panels, amber ribbons for section names, character
art bleeding off the panel edge, chevron bullets and the agency seal. This ticket takes that system onto the screens,
starting with the hub.

**Blocked by:** none (presentation only; no rule and no run schema changes).

**Status:** resolved (points 1–3, then the owner's rounds 2–4: points 5 and 7a-e, point 4 with the Aftermath's art, and point 6 as ticket 17)

- [x] The page carries the manual's band: the blue duotone with its halftone screen, the run's name on an amber ribbon, the agency seal drawn in the band's ink, and a `Reality 01 · Earth-616` stamp.
- [x] Each Agent is a dossier plate: the hero's **large** artwork (not the roster tile) cropped toward the face, the Agent badge, the Aspect chip, the XP plate on amber and the deck plate on paper.
- [x] Each shop space is a tier ribbon (the letter big, the word small, the price on ink) over the offered card, or over a stamped well that says the space's state; a space that rolled its 6 shows the die face.
- [x] Section names are ribbons ("Agents", "Helicarrier shop", "Encounter to settle"), as the manual prints them.
- [x] Every one of these is presentation: no rule, no roll, no run schema, and no new colour — the amber is `--mc-fill-caution`, the band is ink to `--mc-fill-cost`, the halftone is the paper token under opacity.
- [x] Encounter art on the settlement banner (`art/scenarios/<id>/villain.<ext>`) and the loss art on the debrief (`art/outcomes/defeat.avif`). _(Round 4: `view/endeavor-art.ts`, in the hub banner and debrief, the Aftermath card and the map dialog.)_
- [x] The paper grain and halftone as a shared Endeavor surface, so the other four screens inherit it. _(Round 2, M5: the halftone lives in `mc-campaign-page`.)_
- [x] XP and Assets as a resource strip (`mc-stat-tile`) instead of one line of text. _(Ticket 17; its Clearance tile arrives with the clearance milestone, when the record holds a rank to show.)_
- [x] The same treatment on the map, HERO, deck and Aftermath screens. _(Rounds 2–4.)_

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

## Round 2 (2026-12-10, the owner)

The owner read the first pass and asked for five more things. They landed one milestone at a time, each checked in the
browser and committed on its own:

| Milestone | Asked for                                                                                                                                                                                                                   | Landed                                                                                                                                                                                                                                                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| M1 hub    | The shop had unused space: four rows per card — name left and Aspect right, then the card tall, then the buttons. The deck size on the Agent plate does not matter, and a press on the plate should open that Agent's deck. | `.space-top` / `.space-art` / buyer / Buy; the plate is an `mc-press-card` whose press carries `{ type: "decks", agent }`, and the deck screen opens on that Agent (`EndeavorDeckData.agent`). The deck plate is gone.                                                                                                                     |
| M2 map    | Make the Drop Zone cards interesting: `DZ-n` absolute, bottom right and bigger; the difficulty top right and quieter; a background colour per difficulty; the XP prominent and centred.                                     | The tile is coloured by `difficultyKind` (Standard blue, Standard II amber, Expert orange, Expert II red, Heroic I–III purple, deep red, ink); the number is 21px Display in the bottom corner, the difficulty 8px in the top one, the XP 21px vertically centred. The lock's words are read, not drawn (the tile is dimmed and disabled). |
| M3 hero   | The H.E.R.O. card's background should be the hero's own picture.                                                                                                                                                            | `cellOf` now carries the recruit's `picture` (the large hero art) and the cell draws it behind a scrim; an empty cell shows its tier letter as a watermark.                                                                                                                                                                                |
| M4 deck   | Taller cards, a gallery instead of rows even on a desk, the picture on top and a row with the count and Unequip under it.                                                                                                   | `.rows` is `repeat(auto-fill, minmax(138px, 1fr))`, the face is `5 / 7`, the foot is the count and the one move. The card's name and note moved to the cell's accessible label.                                                                                                                                                            |
| M5 rest   | A dot pattern on the light backgrounds, and the horizontal space used with pictures.                                                                                                                                        | The halftone now lives in `mc-campaign-page`, so every campaign and Endeavor screen sits on it; the hub's duplicate screen is gone. The shelf puts the game's wide key art beside the list from 1080px up.                                                                                                                                 |

**Decisions of round 2**

- A space with no offer says its state in the top row, where the card's name would be, and its well carries the tier as a
  watermark: the same words twice in one card read as a bug.
- The DZ tile's colours come from tokens that already exist (`--mc-fill-cost`, `-caution`, `-tough`, `-red`, `-red-deep`,
  `-confused`, `-ink`), so a theme flip still works; no new colour was added.
- The shelf's key art is the widest picture the game already ships (`art/title/wallpaper-2.jpg`, at its `?display` copy),
  because generating a new illustration was not possible here and a new folder under `art/` would need a reader.
- Still open: **(4)** encounter and defeat art on the settlement banner and the debrief, and **(6)** the resource strip.

### Round 3 (2026-12-10): the map, finished by the owner's second read

| Asked for                                                                                               | Landed                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| On a phone the four Hero Tiers are tabs, one shown at a time (C holds DZ-1..3, B 4..5, A 6..8, S 9..10) | `EndeavorTierBandModel.dzs` carries each band's columns; the page keeps its own `tier` (Lit state, no rule); on a phone the printed band gives way to four `tier:<tier>` tabs and each Reality draws only that band's cells, in a grid sized to their number. The map no longer pans sideways. |
| `DZ-n` at 35px, outline only                                                                            | `.dz-name` is 35px Display with `color: transparent` and a 1.5px `-webkit-text-stroke` in the tile's own ink.                                                                                                                                                                                  |
| No padding in the tile                                                                                  | `.dz-body` is `padding: 0`; the three labels sit at 4px from their edges.                                                                                                                                                                                                                      |
| `dz-diff` 4px from the top and the right                                                                | `.dz-diff` is `top: 4px; right: 4px`.                                                                                                                                                                                                                                                          |
| `dz-xp` 4px from the left, 26px                                                                         | `.dz-xp` is `left: 4px; font-size: 26px`.                                                                                                                                                                                                                                                      |

### Round 4 (2026-12-10): the Aftermath and the context art

| Asked for                                               | Landed                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Give the Aftermath its visual pass (item 1 of the list) | The settled Encounter is a card: the box's own villain art beside an `ENCOUNTER` ribbon, the name at 34px and the facts as plates; section names are ribbons; each Agent's XP is an amber plate carrying the round's gain. On a phone the card stacks and the Agents go one under the other.                                                                  |
| Encounter and outcome art where the plan asked (item 4) | `view/endeavor-art.ts` reads the game's own pictures deterministically (`() => 0`, never a roll): `encounterArtOf(scenarioId)` for the hub's settlement banner, the Aftermath's encounter card and the map's launch dialog; `outcomeArtOf(result)` for the hub's debrief (the shared defeat, where a box has no scene). No new asset, no art pipeline change. |

Point 6 (the resource strip) landed as ticket 17; its Clearance tile waits for the clearance milestone. The shared kit and the phone action bar are the two
debts these rounds have been adding.
