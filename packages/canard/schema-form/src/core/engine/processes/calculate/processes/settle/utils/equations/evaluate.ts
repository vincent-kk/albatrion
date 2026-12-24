import type { Graph } from '../../../../structures/graph/types/graph';
import type { State } from '../../../../structures/state/types/state';
import { recordRuleFailure } from './evaluate/recordRuleFailure';

/**
 * Run a formula on the facts it consumed. What it returns is a request the wave may still refuse (`isRequest`,
 * protection), so nothing is stored here. A normal return removes the failure this occurrence had in the operation.
 * @param state - The mounted state; gains the failure of a throw or loses an earlier one.
 * @param id - The field of the formula.
 * @param consumed - The facts `id` consumes, in read order (see `readConsumed`).
 * @param graph - The compiled template owning the field.
 * @param local - The field coordinate in that template.
 * @returns The raw result, or THREW when the expression threw.
 */
export function evaluate(
  state: State,
  id: number,
  consumed: unknown[],
  graph: Graph,
  local: number,
): unknown {
  const { view } = graph;
  const reads = graph.reads[local];
  for (let readIndex = 0; readIndex < reads.length; readIndex++)
    view[reads[readIndex]] = consumed[readIndex];
  try {
    const value = graph.formula[local]!(view);
    state.ruleFailures?.delete(id);
    return value;
  } catch (cause) {
    return recordRuleFailure(state, id, cause, false);
  }
}
