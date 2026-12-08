# `mc-endeavor-hub-page`

The run home (`/endeavor/hub`): one run's two Agents, in the shared campaign frame. Ticket 3 grows this page into the
Helicarrier.

## Properties

| Property | Type                   | Description                                                          |
| -------- | ---------------------- | -------------------------------------------------------------------- |
| `model`  | `EndeavorHubPageModel` | The top bar, the run's name, both Agent cards and the run's actions. |
| `phone`  | `boolean` (reflected)  | Stacked Agent cards and a smaller bar. Set from the model.           |

## Events

| Event             | Detail             | When                                                |
| ----------------- | ------------------ | --------------------------------------------------- |
| `mc-endeavor-hub` | `EndeavorHubEvent` | Back, Delete run, Keep run, Delete run (confirmed). |

## Stops

`back`, then `delete-run` in the action bar — or, while the page is asking, `keep-run` and `confirm-delete` in its place.
Each Agent card is read-only: its hero picture carries the identity's `card-id`, so hovering it on desktop opens the card
hover popover.

The page decides nothing: the screen module (`scenes/endeavor/hub/screen.ts`) loads the run, deletes it and navigates.
