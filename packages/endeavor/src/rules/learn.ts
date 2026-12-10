/**
 * Learning a second Aspect (rulebook v2.2, printed p. 10): 2,500 XP buys one Agent Justice or Leadership and pulls that
 * Aspect's pack — 8 Tier-B, 5 Tier-A and 2 Tier-S — out of the Supply into their Inventory (General Assets).
 *
 * Every card is a weighted draw over the copies left, in the pack's printed order, and every draw appends to the run's roll
 * log, so the same run and seed pull the same pack. A tier with no copies left falls down the Loot chain at the same Aspect
 * (S→A→B→C), and a pack the Supply cannot complete is still charged — the owner's decision — with the shortfall recorded in
 * the event and nothing invented in its place.
 */
import type { CardTier, PoolAspect, PoolEntry } from "../data/assetPool.js";
import type { RngState } from "@mc/engine";
import type { AgentId, EndeavorAgent, EndeavorRun, LearnAspectDetail, OwnedAsset, Roll } from "../run/types.js";
import { withEvent } from "./events.js";
import { fallbackChainOf } from "./loot.js";
import { eligibleEntries, supplyOf, takeFromBucket } from "./pool.js";
import type { EndeavorProblem, LearnProblemCode } from "./problems.js";
import { drawPosition, withRoll } from "./rolls.js";

/** Printed p. 10: "agents must spend 2500 XP each". */
export const LEARN_ASPECT_COST = 2500;

/** The two Aspects the Helicarrier can teach; Basic and the starting Aspect are unlocked at Suit-Up. */
export const LEARNABLE_ASPECTS: readonly PoolAspect[] = ["justice", "leadership"];

/** The pack a learned Aspect brings (printed p. 10), in the order it is pulled: 8 Tier-B, 5 Tier-A, 2 Tier-S. */
export const LEARN_ASPECT_PACK: readonly { readonly tier: CardTier; readonly count: number }[] = [
  { tier: "B", count: 8 },
  { tier: "A", count: 5 },
  { tier: "S", count: 2 },
];

const ASPECT_LABEL: Readonly<Record<PoolAspect, string>> = {
  basic: "Basic",
  protection: "Protection",
  leadership: "Leadership",
  aggression: "Aggression",
  justice: "Justice",
};

const agentLabel = (agent: EndeavorAgent): string => (agent.id === "A1" ? "Agent 1" : "Agent 2");

export type LearnCheck =
  | { readonly ok: true; readonly agent: EndeavorAgent; readonly index: number; readonly cost: number }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<LearnProblemCode>[] };

const refuse = (code: LearnProblemCode, message: string): LearnCheck => ({
  ok: false,
  problems: [{ code, message }],
});

/**
 * The four questions a purchase of an Aspect asks, in order: no Encounter in progress, a learnable Aspect, one this Agent
 * does not already have, and the XP. Pure and never draws, so a screen can dim a button with the same sentence a refused
 * purchase would print.
 */
export function learnCheck(run: EndeavorRun, agentId: AgentId, aspect: PoolAspect): LearnCheck {
  if (run.activeAttempt !== null) {
    return refuse(
      "attempt_in_progress",
      "An Encounter is in progress. The Helicarrier's actions wait until it is settled.",
    );
  }
  if (!LEARNABLE_ASPECTS.includes(aspect)) {
    return refuse(
      "aspect_not_learnable",
      `${ASPECT_LABEL[aspect]} cannot be learned: only Justice and Leadership can (printed p. 10).`,
    );
  }
  const index = run.agents.findIndex((agent) => agent.id === agentId);
  if (index < 0) throw new Error(`unreachable: ${agentId} is not seated in this run`);
  const agent = run.agents[index] as EndeavorAgent;
  if (agent.unlockedAspects.includes(aspect)) {
    return refuse("aspect_already_unlocked", `${agentLabel(agent)} already has ${ASPECT_LABEL[aspect]} unlocked.`);
  }
  if (agent.xp < LEARN_ASPECT_COST) {
    return refuse(
      "not_enough_xp",
      `${agentLabel(agent)} has ${agent.xp} XP; learning ${ASPECT_LABEL[aspect]} costs ${LEARN_ASPECT_COST}.`,
    );
  }
  return { ok: true, agent, index, cost: LEARN_ASPECT_COST };
}

interface Drawn {
  readonly entry: PoolEntry;
  readonly rng: RngState;
  readonly rolls: readonly Roll[];
}

/**
 * One card of the pack: the first tier down the Loot chain with a copy left gets one weighted draw over its remaining
 * copies, logged with the tier the pack asked for and the bucket it actually came from. Null when the chain is empty, and
 * then no draw is consumed.
 */
function drawFromChain(input: {
  readonly pool: EndeavorRun["shared"]["assetPool"];
  readonly rng: RngState;
  readonly rolls: readonly Roll[];
  readonly aspect: PoolAspect;
  readonly tier: CardTier;
}): Drawn | null {
  for (const chainTier of fallbackChainOf(input.tier)) {
    const entries = eligibleEntries(input.pool, chainTier, input.aspect);
    if (entries.length === 0) continue;
    const copies = entries.reduce((sum, entry) => sum + supplyOf(input.pool, entry), 0);
    const [position, rng] = drawPosition(input.rng, copies);
    let walk = position;
    let chosen = entries[entries.length - 1] as PoolEntry;
    for (const entry of entries) {
      const remaining = supplyOf(input.pool, entry);
      if (walk < remaining) {
        chosen = entry;
        break;
      }
      walk -= remaining;
    }
    const rolls = withRoll(input.rolls, {
      purpose: `learn-aspect:${input.tier}`,
      value: position,
      result: `${chosen.printedName} (${input.aspect} ${chosen.cardTier})`,
    });
    return { entry: chosen, rng, rolls };
  }
  return null;
}

export type LearnOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<LearnProblemCode>[] };

/**
 * Buys the Aspect: the XP leaves that Agent, the Aspect joins their unlocked list, the pack leaves the Supply into their
 * General Assets, and one `learn-aspect` event records the cost, the cards and any shortfall.
 */
export function learnAspect(run: EndeavorRun, agentId: AgentId, aspect: PoolAspect, at: string): LearnOutcome {
  const checked = learnCheck(run, agentId, aspect);
  if (!checked.ok) return checked;
  const { agent, index, cost } = checked;

  let pool = run.shared.assetPool;
  let rng = run.shared.rng;
  let rolls = run.shared.rolls;
  const gained: OwnedAsset[] = [];
  let shortfall = 0;
  for (const { tier, count } of LEARN_ASPECT_PACK) {
    for (let drawn = 0; drawn < count; drawn += 1) {
      const card = drawFromChain({ pool, rng, rolls, aspect, tier });
      if (card === null) {
        shortfall += 1;
        continue;
      }
      pool = takeFromBucket(pool, card.entry);
      rng = card.rng;
      rolls = card.rolls;
      gained.push({ cardId: card.entry.cardId, cardTier: card.entry.cardTier, source: "pool" });
    }
  }

  const next: EndeavorAgent = {
    ...agent,
    xp: agent.xp - cost,
    unlockedAspects: [...agent.unlockedAspects, aspect],
    generalAssets: [...agent.generalAssets, ...gained],
  };
  const shortfallNote =
    shortfall === 0 ? "" : ` The Supply could not fill ${shortfall} of the ${gained.length + shortfall} draws.`;
  const history = withEvent(run.history, {
    at,
    kind: "learn-aspect",
    agent: agentId,
    result: `${agentLabel(agent)} learned ${ASPECT_LABEL[aspect]} for ${cost} XP and took ${gained.length} assets from the Supply.${shortfallNote}`,
    detail: { aspect, cost, cardIds: gained.map((asset) => asset.cardId), shortfall } satisfies LearnAspectDetail,
  });
  const agents = run.agents.map((current, seat) => (seat === index ? next : current)) as [EndeavorAgent, EndeavorAgent];
  return {
    ok: true,
    run: { ...run, agents, shared: { ...run.shared, assetPool: pool, rng, rolls }, history },
  };
}
