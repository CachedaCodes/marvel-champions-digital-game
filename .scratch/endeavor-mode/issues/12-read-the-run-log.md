# 12: Read the run's log

**What to build:** A screen that shows what the run has done — every event and every die — so a player can see why the
state is what it is.

**Blocked by:** none (the record has carried `history` and `shared.rolls` since tickets 03–08; nothing renders them).

**Status:** open

- [ ] A new routed page `/endeavor/log`, reachable from the Helicarrier, read-only, with the same campaign frame as the other screens.
- [ ] Events are listed newest first with their number, time, kind, Agent (or "shared") and the one-line result the package already stores.
- [ ] The roll log is a second section: every drawn die in order, with its purpose and result.
- [ ] Settlements and undos are recognisable at a glance (their kind and result), without opening the Aftermath.
- [ ] An empty run says so on both sections rather than showing a blank page.
- [ ] Undo stays where it is: the Helicarrier's single "undo the last settlement" action, unchanged. The log never writes.
- [ ] Desktop and phone both read; the event grid stacks on a phone.

## Plan

_Decided with the owner on 2026-12-10._

| Question    | Decision                                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------------------------- |
| Entry point | A "Run log" action on the Helicarrier, below the Agent plates.                                                   |
| Sections    | Events, then rolls. Both read from the record; the page derives nothing.                                         |
| Order       | Newest first for events (the latest decision is what a player looks for); rolls in draw order, as they happened. |
| Undo        | Not moved: the Helicarrier keeps its one-action undo of the latest settlement.                                   |
| Ownership   | Read-only: the route only loads and draws.                                                                       |
