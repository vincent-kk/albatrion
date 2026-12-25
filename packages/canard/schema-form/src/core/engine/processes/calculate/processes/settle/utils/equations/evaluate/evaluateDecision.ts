import type { Graph } from '../../../../../structures/graph/types/graph';
import type { State } from '../../../../../structures/state/types/state';
import { THREW } from '../../../constants/threw';
import { evaluate } from '../evaluate';

/**
 * Run an expression whose result only counts as true or false.
 * @param state - The mounted state; gains or loses the failure of this occurrence.
 * @param id - The condition or presentation rule.
 * @param consumed - The facts it consumes, in read order.
 * @param graph - The compiled template owning the rule.
 * @param local - The rule's coordinate in that template.
 * @returns The decision, or THREW when the expression threw.
 */
export function evaluateDecision(
  state: State,
  id: number,
  consumed: unknown[],
  graph: Graph,
  local: number,
): unknown {
  const result = evaluate(state, id, consumed, graph, local);
  return result === THREW ? result : !!result;
}
