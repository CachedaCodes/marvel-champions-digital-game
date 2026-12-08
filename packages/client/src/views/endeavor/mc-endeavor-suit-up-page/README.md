# `mc-endeavor-suit-up-page`

Suit-Up (`/endeavor/suit-up`): two Agents' hero and Aspect choices, in the shared campaign frame.

## Properties

| Property | Type                      | Description                                                               |
| -------- | ------------------------- | ------------------------------------------------------------------------- |
| `model`  | `EndeavorSuitUpPageModel` | The intro, both Agent panels, the problem line and the Create run action. |
| `phone`  | `boolean` (reflected)     | Stacked panels, a 2 by 4 hero grid, a smaller bar. Set from the model.    |

## Events

| Event                 | Detail                | When                                           |
| --------------------- | --------------------- | ---------------------------------------------- |
| `mc-endeavor-suit-up` | `EndeavorSuitUpEvent` | Back, a hero pick, an Aspect pick, Create run. |

## Stops

`back`, then each Agent panel in order: `hero:<agent>:<card id>` for the eight Tier-C heroes, `aspect:<agent>:<aspect>`
for the two Aspects; then `create`. A hero or Aspect the other Agent has is drawn dim with the reason and takes no press
(the reason still reads, as every unavailable control does).

Each tile is an `mc-press-card`, so its press is a tap (press and release on it, nothing scrolled between), never the
lift that ends a swipe. A hero tile's `mc-picture-tile` carries the identity's `card-id`, so hovering it on desktop
opens the card hover popover.

The page decides nothing: the screen module (`scenes/endeavor/suit-up/screen.ts`) keeps the choices, asks
`@mc/endeavor`'s `suitUp` through the service and navigates.
