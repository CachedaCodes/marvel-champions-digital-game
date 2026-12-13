/**
 * The SHIELD Tech card's lifecycle: the shared eight-card display, the offer a loss draft carries, the Agent's choice,
 * and the state the commit applies.
 *
 * The card is **campaign state, not an Asset**. It is never in General Assets, never sold, never returned to a pool
 * bucket, and never counted toward 40–50 (`permanent`). Only who holds which of the eight is stored.
 *
 * The choice is made on the loss draft and applied by the commit, so a reload in the middle of the Aftermath loses
 * nothing. A first loss offers a card (`take`); a second consecutive loss offers `keep`, `enhance` (flip it) or `swap`
 * (trade it for another display card). On a victory the commit returns whatever is held to the display.
 */
import type { CardId } from "@mc/content";
import { TECH_DISPLAY } from "../data/tech.js";
import type { AgentId, EndeavorAgent, EndeavorRun, HeldTech, TechDecision, TechOffer } from "../run/types.js";
import type { EndeavorProblem, SettlementProblemCode } from "./problems.js";

export type TechOutcome =
  | { readonly ok: true; readonly run: EndeavorRun }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<SettlementProblemCode>[] };

const refuse = (code: SettlementProblemCode, message: string) => ({
  ok: false as const,
  problems: [{ code, message }],
});

const agentOf = (run: EndeavorRun, agentId: AgentId): EndeavorAgent => {
  const agent = run.agents.find((candidate) => candidate.id === agentId);
  if (!agent) throw new Error(`unreachable: ${agentId} is not seated in this run`);
  return agent;
};

const sameCard = (left: CardId, right: CardId): boolean => String(left) === String(right);

/** The card the other Agent of this run holds, or null: the one card this Agent may never name. */
export function otherAgentTechOf(run: EndeavorRun, agentId: AgentId): CardId | null {
  const other = run.agents.find((agent) => agent.id !== agentId);
  return other?.shieldTech?.cardId ?? null;
}

/** The display's cards this Agent may name: the eight, less whichever card it and the other Agent currently hold. */
export function displayFor(run: EndeavorRun, agentId: AgentId): readonly CardId[] {
  const own = agentOf(run, agentId).shieldTech?.cardId ?? null;
  const other = otherAgentTechOf(run, agentId);
  return TECH_DISPLAY.filter(
    (cardId) => (own === null || !sameCard(cardId, own)) && (other === null || !sameCard(cardId, other)),
  );
}

/** The offer the loss draft carries for one Agent, built from what it holds. Its default needs no answer. */
export function techOfferFor(run: EndeavorRun, agentId: AgentId): TechOffer {
  const held = agentOf(run, agentId).shieldTech;
  return {
    agent: agentId,
    kind: held === null ? "take" : "upgrade",
    cardIds: displayFor(run, agentId),
    decision: held === null ? { kind: "none" } : { kind: "keep" },
  };
}

/** What one Agent's decision does to the card it holds. */
export function applyTech(held: HeldTech | null, decision: TechDecision): HeldTech | null {
  switch (decision.kind) {
    case "none":
      return held;
    case "take":
      return { cardId: decision.cardId, enhanced: false };
    case "keep":
      return held;
    case "enhance":
      return held === null ? null : { ...held, enhanced: true };
    case "swap":
      return { cardId: decision.cardId, enhanced: false };
  }
}

/** Whether a decision is one the offer allows. `null` says it is; a problem says why it is not. */
function decisionProblem(
  run: EndeavorRun,
  agentId: AgentId,
  decision: TechDecision,
): EndeavorProblem<SettlementProblemCode> | null {
  const agent = agentOf(run, agentId);
  const held = agent.shieldTech;
  const available = displayFor(run, agentId);
  const names = (cardId: CardId): boolean => available.some((candidate) => sameCard(candidate, cardId));
  switch (decision.kind) {
    case "none":
      return null;
    case "take":
      if (held !== null) {
        return {
          code: "tech_choice_invalid",
          message: `${agentId} already holds a SHIELD Tech card; keep, enhance or swap it.`,
        };
      }
      if (!names(decision.cardId)) {
        return { code: "tech_choice_invalid", message: `${String(decision.cardId)} is not in the Tech display.` };
      }
      return null;
    case "keep":
    case "enhance":
      if (held === null) {
        return { code: "tech_choice_invalid", message: `${agentId} holds no SHIELD Tech card to ${decision.kind}.` };
      }
      return null;
    case "swap":
      if (held === null) {
        return { code: "tech_choice_invalid", message: `${agentId} holds no SHIELD Tech card to swap.` };
      }
      if (!names(decision.cardId)) {
        return {
          code: "tech_choice_invalid",
          message: `${String(decision.cardId)} is not another card of the Tech display.`,
        };
      }
      return null;
  }
}

/**
 * Answers Agent `agentId`'s Tech offer on the run's draft. The offer, not the Encounter's outcome, is the gate:
 * a loss offers both Agents one, and a team win offers one only to an Agent who called the Life Model Decoy
 * (settled as a loss for that Agent — ticket 26). Refused when the offer is missing, or when the decision names
 * a card the Agent may not have.
 */
export function chooseTech(run: EndeavorRun, agentId: AgentId, decision: TechDecision): TechOutcome {
  const draft = run.pendingSettlement;
  if (!draft) return refuse("no_active_attempt", "The run is not holding a settlement.");
  const offer = draft.tech.find((candidate) => candidate.agent === agentId);
  if (!offer) {
    return refuse(
      "tech_not_offered",
      draft.outcome === "win"
        ? `A won Encounter pays ${agentId} no SHIELD Tech card, so there is nothing to answer.`
        : `The draft carries no Tech offer for ${agentId}.`,
    );
  }
  const problem = decisionProblem(run, agentId, decision);
  if (problem) return { ok: false, problems: [problem] };
  return {
    ok: true,
    run: {
      ...run,
      pendingSettlement: {
        ...draft,
        tech: draft.tech.map((candidate) => (candidate.agent === agentId ? { ...candidate, decision } : candidate)),
      },
    },
  };
}

/**
 * The two Agents' final cards after their decisions, or a refusal when both ended up naming one display card: the
 * display holds a physical card, not a template.
 */
export function settledTechOf(run: EndeavorRun):
  | {
      readonly ok: true;
      readonly held: Readonly<Record<AgentId, HeldTech | null>>;
    }
  | { readonly ok: false; readonly problems: readonly EndeavorProblem<SettlementProblemCode>[] } {
  const draft = run.pendingSettlement;
  if (!draft) {
    return { ok: true, held: { A1: run.agents[0].shieldTech, A2: run.agents[1].shieldTech } };
  }
  // Per Agent, as the draft's offers say: an offered Agent's decision applies its Tech lifecycle (a whole
  // loss, or the Life Model Decoy call on a team win); an unoffered Agent's held card is returned unchanged
  // here, and the commit's win path is what returns it to the display.
  const held: Record<AgentId, HeldTech | null> = { A1: null, A2: null };
  for (const agent of run.agents) {
    const decision = draft.tech.find((offer) => offer.agent === agent.id)?.decision;
    held[agent.id] = decision === undefined ? agent.shieldTech : applyTech(agent.shieldTech, decision);
  }
  const first = held.A1;
  const second = held.A2;
  if (first && second && sameCard(first.cardId, second.cardId)) {
    return refuse("tech_choice_invalid", `Both Agents cannot hold ${String(first.cardId)}: the display has one copy.`);
  }
  return { ok: true, held };
}

/** The Tech card an Agent's deck holds, or null: `deckOf` appends it, so this is what the deck's list carries. */
export function heldTechInDeck(agent: EndeavorAgent): CardId | null {
  return agent.shieldTech?.cardId ?? null;
}
