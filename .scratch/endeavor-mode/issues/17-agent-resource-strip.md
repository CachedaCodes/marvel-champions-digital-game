# 17: The Agent plate's resource strip (ticket 09, point 6)

**What to build:** Point 6 of ticket 09: XP and Assets as a resource strip of `mc-stat-tile`s on each Agent's plate in the
Helicarrier, instead of one line of text. Ticket 09's other open points (4, 5 and 7) already landed in its rounds 2–4;
this ticket takes the last one.

**Blocked by:** none (presentation only; no rule and no run schema changes).

**Status:** resolved (2026-12-12)

- [x] Each Agent plate shows its resources as a strip of boxed counts (`mc-stat-tiles`), not a line of text: XP balance and owned Assets.
- [x] "Assets" counts every Asset the Agent owns: the ones in the deck (`deckAssets`) and the General Assets outside it.
- [x] The strip is data-driven (`resources` on the Agent model), so the Clearance tile joins it with the clearance milestone without a view change.
- [x] Clearance is not shown yet: the run record holds no clearance rank, and inventing one (a dash or a zero) would state a rule the build has not made.
- [x] The plate still opens that Agent's deck, and the strip's words stay readable to assistive technology.
- [x] No rule, roll, schema or colour change: the tiles are the shared kit over the existing tokens.

## Plan

| Question                          | Source                       | Decision                                                                                                                                                                                                                          |
| --------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What does the strip show today?   | run record                   | XP (the spendable balance) and Assets (owned copies). Clearance has no field in the record yet (ticket 16 notes it joins `AssetSource` later), so its tile arrives with the clearance milestone, as a third entry in `resources`. |
| What counts as an Agent's Assets? | `run/types.ts` (Glossary)    | Every owned Asset: `deckAssets` plus `generalAssets`. Counting only General Assets would call a fresh Suit-Up Agent asset-less while its package sits in the deck.                                                                |
| Which kit?                        | ticket 09, point 6           | `mc-stat-tiles` with the flat `tiles` list (boxed counts, wrapping by CSS), the kit ticket 09 named. The plate's facts column sets a smaller `--mc-stat-tile-min` so two tiles fit a phone.                                       |
| Where do the words come from?     | `view/endeavor-hub-model.ts` | `xpLabelOf` (existing) and a new `ownedAssetsLabelOf`, both i18n words in plain data; the view only draws them.                                                                                                                   |

## What landed

- The Agent plate's one line of text (`"XP 0"` on amber) is gone. Each plate now ends with a resource strip: `mc-stat-tiles`
  boxed counts for the XP balance and the Assets owned, through the shared kit ticket 09 named.
- The model carries the strip as data: `EndeavorAgentCardModel.resources` replaces `xp`, as `StatTile`s built in
  `agentCardOf` from `xpLabelOf` and `ownedAssetsLabelOf` (both thousands-formatted, so the strip reads alike). "Assets"
  counts `deckAssets + generalAssets`, so a fresh Suit-Up Agent reads `Assets 25`, not zero. The plate's accessible name
  carries the tiles' words too, since an `aria-label` on the press card would otherwise replace them.
- Clearance is not drawn: the record holds no clearance rank yet, and a dash or zero would state a rule the build has not
  made. The clearance milestone adds its tile as a third entry in `resources`; no view change will be needed.
- Presentation only: the plate still opens that Agent's deck, no rule, roll, schema or colour changed (the tiles take the
  shared kit's own frame), and the now-dead `.plate` styles are removed.
- Verified in the browser at the five standing sizes (se, pixel, tablet portrait, tablet, desktop): the two tiles sit side
  by side at the foot of each plate, including a 375px phone, where `--mc-stat-tile-min` is lowered to 68px so the strip
  fits the facts column.
- Tests: the hub page model (each Agent's two tiles, computed from the fixture record) and the hub element (four boxed
  counts in order across both plates). Not run, per the owner's rule.
