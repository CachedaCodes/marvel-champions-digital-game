# 14: Deploy a recruited hero and seat the right deck for the Encounter

**What to build:** Each Agent may command any hero recruited in the Reality being played, chosen in the launch dialog.
The seat regenerates that Agent's deck from the hero's own kit plus the Agent's starter package, keeping every owned Asset,
and the launch refuses a seat whose deck would be illegal.

**Blocked by:** none.

**Status:** resolved (2026-12-12)

- [x] A launch names one hero per Agent, in seat order, and records them in the launch record.
- [x] Only heroes recruited in the Drop Zone's Reality may be seated (rulebook v2.2 p. 8: _"Heroes may only encounter drop-zones within the reality they are currently recruited"_). A hero from another Reality, or a hero neither Agent recruited, is refused.
- [x] An Agent with no hero in that Reality cannot launch that Reality's DZ (`hero_not_seated`); the dialog says so.
- [x] Seating rebuilds the Agent's deck from the chosen hero's identity set plus the Agent's own starter package and the owned Assets already in the deck. `generalAssets` does not move.
- [x] A seat whose rebuilt deck is illegal (for example a 16-card identity set over a 50-card deck) is refused with `deck_illegal`, naming the Agent and the counted size.
- [x] The launch dialog shows, per Agent, the heroes eligible in that Reality and which one is seated, so the choice is informed.
- [x] The default seat is the last hero this Agent commanded in that Reality; failing that, its current identity if eligible; failing that, the first eligible hero.
- [x] The launch's history line and detail name the seated heroes, so the record says who played.
- [x] Record schema 7 → 8 for the launch detail's `heroCardIds`; mode version stays `"3"` (no mode data changed).

## Plan

| Question                                  | Source                                    | Decision                                                                                                                                                                                                                                                              |
| ----------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| May an Agent use more than one hero?      | Endeavor rulebook v2.2, H.E.R.O. document | Yes: after recruiting Nebula, _"Agent #1 may now use either Nebula or She-Hulk"_ (p. 7). A recruited hero is not a replacement forced by the recruit.                                                                                                                 |
| Which heroes may be seated?               | same, "Additional rules"                  | Only the heroes written in that Agent's document for the DZ's Reality (p. 8). The starting hero is in R-01/Tier C, so R-01 always has one.                                                                                                                            |
| What is a seat's deck?                    | Suit-Up (p. 3) + the run's deck rules     | The chosen hero's identity set at its printed quantities, plus the Agent's own starter package and the owned Assets kept in the deck. The stored deck is rebuilt from the same `deckAssets`, so nothing is lost or duplicated.                                        |
| What happens to owned Assets on a switch? | owner decision, 2026-12-12                | They stay owned. Assets in the deck stay in the deck; General Assets stay outside it. A seat that no longer fits 40–50 is refused, not silently trimmed.                                                                                                              |
| Where is the choice made?                 | owner decision, 2026-12-12                | In the launch dialog, per Agent, for the open DZ's Reality. The launch is still the screen's only write; choosing a hero changes local state only.                                                                                                                    |
| How does the dialog default?              | owner decision, 2026-12-12                | `defaultHeroesOf(run, reality)` answers for both the dialog and a launch that names no heroes: the last launch at that Reality names the default seat (its `heroCardIds`); otherwise the Agent's current hero when it is eligible; otherwise the first eligible hero. |
| What if the rebuilt deck is illegal?      | the run's existing deck rule              | `launchCheck` refuses with `deck_illegal`, worded for the Agent. A 16-card identity set on a 50-card deck is the case that makes it reachable; the player unequips an Asset first.                                                                                    |
| Does a seat need its own history event?   | owner decision, 2026-12-12                | No: the launch event is the decision, and its detail carries both heroes. Seating outside a launch does not exist.                                                                                                                                                    |
| Where is the state kept?                  | —                                         | Record schema 7 → 8 for `LaunchDetail.heroCardIds`; mode version stays `"3"`. The agents' active identities and decks are ordinary run state, rewritten by the launch.                                                                                                |

## What landed

- `@mc/endeavor`: `EndeavorLaunchChoice.heroCardIds` names the hero each Agent commands; omitted, it is the same
  `defaultHeroesOf(run, reality)` the dialog starts with (the last hero that Agent commanded there, else its current
  identity when it was recruited there, else its first recruit there), so a programmatic launch and the screen cannot
  disagree. `launchCheck` refuses a seat whose hero is not in `playableHeroesOf(run, agent, reality)` (`hero_locked`),
  the same hero for both Agents (`hero_locked`), or no hero (`hero_not_seated`), then judges the rebuilt deck at both the
  run and engine levels (`deck_illegal`). `deployedAgentOf` swaps the identity and rebuilds the deck from the same owned
  Assets.
- The launch deploys the named heroes on the run, records `heroCardIds` in the `launch` event, names them in its result
  line, and builds both game seats from the deployed Agents.
- The map's launch dialog has a **Heroes** section: one row per Agent with the hero it commands, the counted size that
  hero would play, and every hero it recruited in the DZ's Reality. Choosing another hero is local state; Launch remains
  the screen's only write. The row is `fixed` (information, not a control) when the Reality gives that Agent one hero.
- Schema 7 → 8 for `LaunchDetail.heroCardIds`; mode version stays `"3"`.
- Tests: the package (default seat per Reality, identity-set swap with the package kept, the four refusals including the
  50 → 51 case), the map page model (the Deploy rows, the default seat, the choice's heroes) and the map screen (deploy,
  then launch with the new identity). Not run, per the owner's rule.
