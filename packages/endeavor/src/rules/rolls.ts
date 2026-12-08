/**
 * The run's rolls: the two draws Endeavor makes and the log every draw appends to.
 *
 * There is no random-number generator here. The mode rolls on the engine's seeded mulberry32 (`RngState`, `nextInt`,
 * `nextUint32`), so a run replays from its seed and the engine owns the one implementation. A draw always advances the
 * state exactly once — including a weighted draw over a single copy — because a roll log that says "draw 41" must be
 * the state after 41 draws, whatever the distribution was.
 */
import { nextInt, nextUint32, type RngState } from "@mc/engine";
import type { Roll } from "../run/types.js";

/** One die: a face in `1..sides`, and the state after the roll. */
export function drawDie(rng: RngState, sides: number): readonly [number, RngState] {
  if (sides < 2) throw new RangeError("a die needs at least two faces");
  const [zeroBased, next] = nextInt(rng, sides);
  return [zeroBased + 1, next];
}

/**
 * One position in `0 ..< total`, the way a physical stack is cut: used for quantity-weighted draws, where `total` is
 * the number of copies still available. Consumes exactly one draw even when only one copy is left.
 */
export function drawPosition(rng: RngState, total: number): readonly [number, RngState] {
  if (total < 1) throw new RangeError("a weighted draw needs at least one copy to choose from");
  const [raw, next] = nextUint32(rng);
  return [raw % total, next];
}

/** Appends one entry to the run's roll log; its sequence number is the log's own length plus one. */
export function withRoll(rolls: readonly Roll[], entry: Pick<Roll, "purpose" | "value" | "result">): readonly Roll[] {
  return [...rolls, { n: rolls.length + 1, ...entry }];
}
