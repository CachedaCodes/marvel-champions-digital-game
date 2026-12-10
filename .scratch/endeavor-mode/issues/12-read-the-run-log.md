# 12: Read the run's log

**What to build:** A screen that shows what the run has done — every event and every die — so a player can see why the
state is what it is.

**Blocked by:** none (the record has carried `history` and `shared.rolls` since tickets 03–08; nothing renders them).

**Status:** resolved (2026-12-10)

- [x] A new routed page `/endeavor/log`, reachable from the Helicarrier, read-only, with the same campaign frame as the other screens.
- [x] Events are listed newest first with their number, time, kind, Agent (or "shared") and the one-line result the package already stores.
- [x] The roll log is a second section: every drawn die in order, with its purpose and result.
- [x] Settlements and undos are recognisable at a glance (their kind and result), without opening the Aftermath.
- [x] An empty run says so on both sections rather than showing a blank page.
- [x] Undo stays where it is: the Helicarrier's single "undo the last settlement" action, unchanged. The log never writes.
- [x] Desktop and phone both read; the event grid stacks on a phone.

## Plan

_Decided with the owner on 2026-12-10._

| Question    | Decision                                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------------------------- |
| Entry point | A "Run log" action on the Helicarrier, below the Agent plates.                                                   |
| Sections    | Events, then rolls. Both read from the record; the page derives nothing.                                         |
| Order       | Newest first for events (the latest decision is what a player looks for); rolls in draw order, as they happened. |
| Undo        | Not moved: the Helicarrier keeps its one-action undo of the latest settlement.                                   |
| Ownership   | Read-only: the route only loads and draws.                                                                       |

### What landed

- `packages/client/src/scenes/endeavor/log/`: the scene identity, `logStateFor` / `logPageModelOf` (events reversed so the
  latest is first, rolls in draw order, both sections' empty lines, and `loggedAtLabelOf` / `rollPurposeLabelOf` for the
  record's own wording) and the screen, which only loads the run and goes back.
- `views/endeavor/mc-endeavor-log-page/` and `mc-endeavor-log-route/`: the page and its route. A settlement or an undo
  carries a caution edge and a caution chip on its kind, so the decision that explains the run is found at a glance.
  There is no action bar: the page never writes.
- The Helicarrier gained a secondary **Run log** action below the Agent plates, available whatever the run is waiting
  on (a draft, a debrief), because the log only reads.
- Route, scene table, keys and i18n entries; `GLOSSARY.md` gained the screen's own entry.
- Tests: the page model (order, kinds, owners, purposes, empty sections, unreadable run), the screen (read, missing,
  failed read, back, and no write) and the page element (sections, prominence, dies, empty lines, back).
