import type { Graph } from '../../../../structures/graph/types/graph';
import type { State } from '../../../../structures/state/types/state';
import { recordRuleFailure } from './evaluate/recordRuleFailure';

/**
 * Run a formula on the facts it consumed. What it returns is a request the wave may still refuse (`isRequest`,
 * protection), so nothing is stored here. A throw is counted in `instrument`.
 * @param state - The mounted state; gains the failure of a throw.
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
    return graph.formula[local]!(view);
  } catch (cause) {
    return recordRuleFailure(state, id, cause, false);
  }
}
