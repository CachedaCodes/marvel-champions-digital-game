/**
 * Research and Development (rulebook v2.2, printed p. 10): 750 XP buys one Agent a bundle of one unlocked Aspect,
 * drawn from the Supply. One D6 from the run's stream decides the bundle — 1–2: 3 Tier-B; 3–4: 1 Tier-B and 1 Tier-A;
 * 5–6: 1 Tier-S — and every card is a weighted draw over the copies left, taken in bundle order, so the same run and
 * seed buy the same bundle.
 *
 * The XP is charged up front, before the roll, as a purchase is. A tier with no copies left falls down within the
 * Aspect at the moment that card is drawn (S→A→B); below B the Supply cannot pay that card at all, and it pays
 * 100 XP compensation instead — ticket 19's reading of the Loot cascade, settled so the paid roll always pays its
 * value. One `research-and-development` event records the roll, the granted cards and the compensation, so the
 * Assets checklist (ticket 21) can replay the grant.
 */
import type { CardTier, PoolAspect } from "../data/assetPool.js";
import type { AgentId, EndeavorAgent, EndeavorRun, OwnedAsset, ResearchDetail } from "../run/types.js";
import { withAchievementPayments } from "./achievements.js";
import { drawDownChain } from "./draw.js";
import { withEvent } from "./events.js";
import { COMPENSATION_XP } from "./loot.js";
import { takeFromBucket } from "./pool.js";
import type { EndeavorProblem, ResearchProblemCode } from "./problems.js";
import { drawDie, withRoll } from "./rolls.js";

/** Printed p. 10: an R&D bundle costs 750 XP. */
export const RESEARCH_COST = 750;

/** The bundle each face pays, in draw order, all of the chosen Aspect (printed p. 10). */
export const RESEARCH_BUNDLE_BY_FACE: Readonly<Record<number, readonly CardTier[]>> = {
  1: ["B", "B", "B"],
  2: ["B", "B", "B"],
  3: ["B", "A"],
  4: ["B", "A"],
  5: ["S"],
  6: ["S"],
};

/** What the bundle roll's result says, face by face. */
const BUNDLE_LABEL: Readonly<Record<number, string>> = {
  1: "3 Tier-B cards",
  2: "3 Tier-B cards",
  3: "1 Tier-B and 1 Tier-A card",
  4: "1 Tier-B and 1 Tier-A card",
  5: "1 Tier-S card",
  6: "1 Tier-S card",
};

/** Where one card may fall when its tier is empty: down within the Aspect, and no lower than B (ticket 19). */
const CHAIN_TO_B: Readonly<Record<CardTier, readonly CardTier[]>> = {
  C: ["C"],
  B: ["B"],
  A: ["A", "B"],
  S: ["S", "A", "B"],
};

const ASPECT_LABEL: Readonly<Record<PoolAspect, string>> = {
  basic: "Basic",
  protection: "Protection",
  leadership: "Leadership",
  aggression: "Aggression",
  justice: "Justice",
};

const agentLabel = (agent: EndeavorAgent): string => (agent.id === "A1" ? "Agent 1" : "Agent 2");

export type ResearchCheck =
  | { readonly ok: true; readonly agent: EndeavorAgent; readonly index: number; readonly cost: number }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<ResearchProblemCode>[] };

const refuse = (code: ResearchProblemCode, message: string): ResearchCheck => ({
  ok: false,
  problems: [{ code, message }],
});

/**
 * The questions an R&D purchase asks, in order: no Encounter in progress, no Settlement draft pending, no debrief
 * owed — the Helicarrier's actions are taken between Encounters only — then an Aspect this Agent has unlocked and
 * the XP. Pure and never draws, so a screen can dim a button with the same sentence a refused purchase would print.
 */
export function researchCheck(run: EndeavorRun, agentId: AgentId, aspect: PoolAspect): ResearchCheck {
  if (run.activeAttempt !== null) {
    return refuse(
      "attempt_in_progress",
      "An Encounter is in progress. The Helicarrier's actions wait until it is settled.",
    );
  }
  if (run.pendingSettlement !== null) {
    return refuse(
      "settlement_pending",
      "A Settlement draft is pending. The Helicarrier's actions wait until its Aftermath is resolved.",
    );
  }
  if (run.debrief !== null) {
    return refuse(
      "debrief_pending",
      "This run owes the Helicarrier its debrief. The Helicarrier's actions wait until it is performed.",
    );
  }
  const index = run.agents.findIndex((agent) => agent.id === agentId);
  if (index < 0) throw new Error(`unreachable: ${agentId} is not seated in this run`);
  const agent = run.agents[index] as EndeavorAgent;
  if (!agent.unlockedAspects.includes(aspect)) {
    return refuse("aspect_not_unlocked", `${ASPECT_LABEL[aspect]} is an Aspect ${agentLabel(agent)} has not unlocked.`);
  }
  if (agent.xp < RESEARCH_COST) {
    return refuse("not_enough_xp", `${agentLabel(agent)} has ${agent.xp} XP; an R&D bundle costs ${RESEARCH_COST}.`);
  }
  return { ok: true, agent, index, cost: RESEARCH_COST };
}

export type ResearchOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<ResearchProblemCode>[] };

/**
 * Buys the bundle: the 750 XP leaves that Agent before the D6 is drawn from the run's stream, each card of the
 * rolled bundle leaves the Supply into their General Assets (falling a tier within the Aspect while it can, then
 * paying 100 XP compensation per card it cannot pay), and one `research-and-development` event records the roll,
 * the cards and the compensation. There is no per-visit or per-Agent limit.
 */
export function buyResearchBundle(run: EndeavorRun, agentId: AgentId, aspect: PoolAspect, at: string): ResearchOutcome {
  const checked = researchCheck(run, agentId, aspect);
  if (!checked.ok) return checked;
  const { agent, index, cost } = checked;

  const [face, afterDie] = drawDie(run.shared.rng, 6);
  let rng = afterDie;
  let rolls = withRoll(run.shared.rolls, {
    purpose: "research-and-development:bundle",
    value: face,
    result: BUNDLE_LABEL[face] as string,
  });
  const bundle = RESEARCH_BUNDLE_BY_FACE[face] as readonly CardTier[];

  let pool = run.shared.assetPool;
  const gained: OwnedAsset[] = [];
  let compensation = 0;
  for (const tier of bundle) {
    const drawn = drawDownChain({
      pool,
      rng,
      rolls,
      tier,
      aspect,
      purpose: `research-and-development:${tier}`,
      chain: CHAIN_TO_B[tier],
    });
    if (drawn === null) {
      compensation += COMPENSATION_XP;
      continue;
    }
    pool = takeFromBucket(pool, drawn.entry);
    rng = drawn.rng;
    rolls = drawn.rolls;
    gained.push({ cardId: drawn.entry.cardId, cardTier: drawn.entry.cardTier, source: "pool" });
  }

  const next: EndeavorAgent = {
    ...agent,
    xp: agent.xp - cost + compensation,
    generalAssets: [...agent.generalAssets, ...gained],
  };
  const shortfall = bundle.length - gained.length;
  const compensationNote =
    shortfall === 0
      ? ""
      : ` The Supply could not pay ${shortfall} of the ${bundle.length} draws, so ${agentLabel(agent)} was paid ${compensation} XP compensation instead.`;
  const taken = gained.length === 1 ? "1 asset" : `${gained.length} assets`;
  const history = withEvent(run.history, {
    at,
    kind: "research-and-development",
    agent: agentId,
    result:
      `${agentLabel(agent)} bought an R&D bundle of ${ASPECT_LABEL[aspect]} for ${cost} XP ` +
      `(rolled ${face}) and took ${taken} from the Supply.${compensationNote}`,
    detail: { aspect, cost, roll: face, cards: gained, compensation } satisfies ResearchDetail,
  });
  const agents = run.agents.map((current, seat) => (seat === index ? next : current)) as [EndeavorAgent, EndeavorAgent];
  const bought: EndeavorRun = { ...run, agents, shared: { ...run.shared, assetPool: pool, rng, rolls }, history };
  // A first R&D package pays its Solo Operations Drop at this cause (ticket 21); the bundle's cards may also
  // complete an Aspect collection, whose XP lands here too.
  return { ok: true, run: withAchievementPayments(bought, at) };
}
