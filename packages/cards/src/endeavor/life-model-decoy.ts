/**
 * The Life Model Decoy's in-Encounter activation (ticket 26, productionizing ticket 25's spike): once per
 * Encounter per Agent, call the replacement — heal your hero or remove threat from a scheme, at standard
 * (5) or advanced (7) values — and record the call for settlement, with no edit inside `packages/engine` or
 * `packages/content`.
 *
 * The route, following the SHIELD Tech precedent (`wave5/sm/campaign/shield-tech.ts`):
 *
 * - The card record is owned by `@mc/endeavor` (`data/lmd.ts`, the content role — a synthetic Setup +
 *   Permanent campaign upgrade no ordinary pool carries). This module owns only its scripting: one generic
 *   `action` per face, which the client folds into an Endeavor game's pool and deps through a synthesized
 *   pack (`sessionConfigOf`). The abilities are deliberately **not** merged into `PLAYABLE_ABILITIES`: the
 *   card is absent from every ordinary game, so nothing here can be scripted into one by accident.
 * - `discardThis` is the once-per-Encounter enforcement. `AbilityLimit.period` has no "game" value
 *   (`packages/engine/src/abilities.ts`), so a printed limit cannot say this; the discard is the machinery
 *   that can — and because the card is double-sided (`flipSide`), the discard from play removes it from
 *   the game instead of the discard pile (RRG 1.8 "Double-Sided Card", p. 17; `removedAsDoubleSided` in
 *   `packages/engine/src/effects.ts`), so it cannot be searched back, reshuffled or replayed, and the
 *   `discardSelf` in-play guard refuses a second use outright. Setup cannot re-fire mid-game either.
 * - Each branch also resolves `recordInCampaignLog("lmdCall", …)` per seat (`packages/cards/src/dsl/
 *   effects.ts`), so the call accumulates in the finished game's `campaignWrites` whatever the outcome and
 *   settlement detects it from the game's own record instead of trusting a UI flag. The option strings
 *   (`heal-5`/`threat-5`/`heal-7`/`threat-7`) are the `LmdCall` values `@mc/endeavor` settles from.
 *
 * The ability ids use the code `99701` — unused by every real card and every test fixture in the pool
 * (`99001`/`99002` are the fixtures' codes) — with the Tech a/b face convention, because the base DSL's
 * validator accepts only five-digit `<cardCode>.<slug>` ids (`packages/cards/src/dsl/validate.ts`). The
 * pack-loader shape (`x.<pack>.<number>.<slug>`) is for abilities authored through the mod SDK, which
 * imports `@mc/cards` — never the reverse — so it is unavailable here. The endeavor card record names
 * these same two ids; the client's session test assembles record + abilities and proves they agree.
 */
import type { AbilityRegistry } from "@mc/engine";
import {
  action,
  chooseOne,
  defineAbilities,
  discardThis,
  heal,
  logOption,
  option,
  recordInCampaignLog,
  removeThreatFromAScheme,
  you,
  yourIdentity,
} from "../dsl/index.js";

/** The standard face's activation (`99701a`), as the endeavor card record names it. */
export const ENDEAVOR_LMD_ACTION_ID = "99701a.lmd-action";
/** The Advanced face's activation (`99701b`): advanced replaces standard, never beside it. */
export const ENDEAVOR_LMD_ADVANCED_ACTION_ID = "99701b.lmd-advanced-action";

const callTheLmd = (amount: 5 | 7) =>
  action(
    { cost: discardThis },
    chooseOne(
      option(
        `Heal ${amount} damage from your identity`,
        heal(amount, yourIdentity),
        recordInCampaignLog("lmdCall", logOption(`heal-${amount}`), { seat: you }),
      ),
      option(
        `Remove ${amount} threat from a scheme`,
        ...removeThreatFromAScheme(amount),
        recordInCampaignLog("lmdCall", logOption(`threat-${amount}`), { seat: you }),
      ),
    ),
  );

/**
 * Both faces' activations: standard values on the front, advanced on the flip side (`grantFaces` at launch
 * turns an advanced copy over). Exported for the client to fold into the synthesized LMD pack beside the
 * endeavor-owned card record; registered nowhere global.
 */
export const ENDEAVOR_LMD_ABILITIES: AbilityRegistry = defineAbilities({
  [ENDEAVOR_LMD_ACTION_ID]: callTheLmd(5),
  [ENDEAVOR_LMD_ADVANCED_ACTION_ID]: callTheLmd(7),
});
