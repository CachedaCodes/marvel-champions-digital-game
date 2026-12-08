# `mc-endeavor-hub-page`

The Helicarrier (`/endeavor/hub`): one run's two Agents and the three-space shop, in the shared campaign frame. A new
run starts with three unrestocked spaces; Restock asks first and is the only control that rolls the dice.

## Properties

| Property | Type                   | Description                                                                    |
| -------- | ---------------------- | ------------------------------------------------------------------------------ |
| `model`  | `EndeavorHubPageModel` | The top bar, the run's name, both Agent cards, the shop and the run's actions. |
| `phone`  | `boolean` (reflected)  | Stacked Agent cards and shop spaces, and a smaller bar. Set from the model.    |

The shop model carries one row per space (`EndeavorShopSpaceModel`): its tier and cost, the offered card's name and id
(so a mouse over its face opens the card hover), the Aspect it rolled, and whether it waits on an Agent's choice. The
confirm and "Your Choice" models are `EndeavorRestockConfirmModel` and `EndeavorChoiceModel`.

## Events

| Event             | Detail             | When                                                                                                                            |
| ----------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `mc-endeavor-hub` | `EndeavorHubEvent` | Back, Delete run, Keep run, Delete run (confirmed), Restock, Keep shop, Restock (confirmed), Choose the Aspect, Pick an Aspect. |

`keep-shop` is the one "leave the shop as it is" answer: it closes the Restock confirmation, and it also closes "Your
Choice" (the space stays unresolved). `pick-aspect` carries the tier and the Aspect; the screen applies the package's
rule and saves.

## Stops

`back`, then in the body an unresolved space's `choose-aspect:<tier>`, then in the action bar `restock` and
`delete-run` — or, while the page is asking, `keep-run` and `confirm-delete` in their place. The dialogs are modals:
`keep-shop` and `confirm-restock` while Restock asks, and `aspect:<aspect>` for the five pool Aspects plus
`close-choice` while "Your Choice" is up.

Each Agent card is read-only: its hero picture carries the identity's `card-id`, and an offered card its own, so hovering
either on desktop opens the card hover popover.

The page decides nothing and rolls nothing: the screen module (`scenes/endeavor/hub/screen.ts`) loads the run, calls
`restockShop`/`resolveShopChoice` on a confirmed press, saves through `EndeavorService.saveRun`, and navigates.
