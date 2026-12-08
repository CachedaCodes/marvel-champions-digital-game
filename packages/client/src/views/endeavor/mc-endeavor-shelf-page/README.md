# `mc-endeavor-shelf-page`

The Endeavor shelf (`/endeavor`): every stored run on one scrolling page, in the shared campaign frame.

## Properties

| Property | Type                     | Description                                                                                     |
| -------- | ------------------------ | ----------------------------------------------------------------------------------------------- |
| `model`  | `EndeavorShelfPageModel` | The top bar, the note, the rows (or the empty / loading / failed state) and the New run action. |
| `phone`  | `boolean` (reflected)    | Tighter gutters, a smaller bar and a stacked row. Set from the model.                           |

## Events

| Event               | Detail               | When                                                      |
| ------------------- | -------------------- | --------------------------------------------------------- |
| `mc-endeavor-shelf` | `EndeavorShelfEvent` | Back, New run, Open, Delete, Keep run, Delete run, Retry. |

`Delete` asks in the row itself (`Keep run` / `Delete run`), so the question needs no modal and both answers are focus
stops. Every control is a `data-stop`, in the row's order: `open:<run id>`, `delete:<run id>` (or `keep:<run id>`,
`confirm-delete:<run id>` while asking), then `new-run` in the action bar.

## Parts

- `mc-campaign-page`: the frame (ink bar, content, action bar).
- `mc-campaign-status`: loading and the read's failure, with Retry.
- `mc-empty-state`: no runs yet.
- `mc-button` / `mc-hint-button`: Open, Delete, Keep run, Delete run, New run.

The page decides nothing: it renders the model and raises one typed event. The screen module
(`scenes/endeavor/shelf/screen.ts`) loads, deletes and navigates.
