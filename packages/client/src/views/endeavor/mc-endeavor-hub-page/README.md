# `mc-endeavor-hub-page`

The Helicarrier (`/endeavor/hub`): one run's two Agents and the three-space shop, in the shared campaign frame. A new
run starts with three unrestocked spaces; Restock asks first and is the only control that rolls the dice.

It wears the rulebook's own look (the training manual the mode comes from): the blue duotone band with its halftone
screen across the head of the page, the run's name on an amber ribbon, the agency seal and a `Reality 01 · Earth-616`
stamp; section ribbons in place of plain captions; each Agent as a dossier plate (the hero's own artwork, the Aspect
chip and the XP and deck plates); each shop space as a tier ribbon (the letter big, the price on ink) over the offered
card or a stamped well.

## Properties

| Property | Type                   | Description                                                                                                                                                                    |
| -------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `model`  | `EndeavorHubPageModel` | The top bar, the band (kicker, run name, Reality), both Agent plates, the Run log action, the Learn an Aspect and Research and Development sections, the shop and the actions. |
| `phone`  | `boolean` (reflected)  | Stacked Agent plates, learn rows and shop spaces, a smaller band and a smaller bar. Set from the model.                                                                        |

The shop model carries one row per space (`EndeavorShopSpaceModel`): its tier and cost, the offered card's name and id
(so a mouse over its face opens the card hover), the Aspect it rolled, and whether it waits on an Agent's choice. The
confirm and "Your Choice" models are `EndeavorRestockConfirmModel` and `EndeavorChoiceModel`.

An Agent's `picture` is the hero's **large** artwork, not the roster tile: the plate is character art, so the screen asks
`heroPictureOf` for the original and the tile crops it toward the face. Its `aspect` carries both the id (the chip's own
colour) and the word.

A space with nothing to offer says so in the well itself, as a rotated stamp (`sold`, `empty`, `unrestocked`); a space
that rolled its 6 shows the die face, and its words sit beside it under the Choose button.

## Events

| Event             | Detail             | When                                                                                                                                                                                                                                                                                  |
| ----------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mc-endeavor-hub` | `EndeavorHubEvent` | Back, Delete run, Keep run, Delete run (confirmed), Restock, Keep shop, Restock (confirmed), Choose the Aspect, Pick an Aspect, Buy, Keep buy, Buy (confirmed), Learn an Aspect, Keep learning, Learn (confirmed), Buy an R&D bundle, Keep research, Buy bundle (confirmed), Run log. |

`keep-shop` is the one "leave the shop as it is" answer: it closes the Restock confirmation, and it also closes "Your
Choice" (the space stays unresolved). `pick-aspect` carries the tier and the Aspect; the screen applies the package's
rule and saves. `learn` carries the Agent and the Aspect, and `confirm-learn` is its confirmation. `research` carries
the Agent and the Aspect an R&D bundle is bought of, and `confirm-research` is its confirmation.

## Stops

`back`, then in the body each Agent plate (`decks:<agent>`), the `log` action, and — between Encounters — each Learn row
(`learn:<agent>:<aspect>`) and each R&D row (`research:<agent>:<aspect>`); then in the action bar `restock` and
`delete-run` — or, while the page is asking, `keep-run` and `confirm-delete` in their place. The dialogs are modals:
`keep-shop` and `confirm-restock` while Restock asks, `aspect:<aspect>` for the five pool Aspects plus `close-choice`
while "Your Choice" is up, `keep-buy`/`confirm-buy` while Buy asks, `keep-learn`/`confirm-learn` while learning asks,
and `keep-research`/`confirm-research` while an R&D bundle asks.

Each Agent plate is read-only: its hero picture carries the identity's `card-id`, and an offered card its own, so hovering
either on desktop opens the card hover popover.

The page decides nothing and rolls nothing: the screen module (`scenes/endeavor/hub/screen.ts`) loads the run, calls
`restockShop`/`resolveShopChoice` on a confirmed press, saves through `EndeavorService.saveRun`, and navigates.
