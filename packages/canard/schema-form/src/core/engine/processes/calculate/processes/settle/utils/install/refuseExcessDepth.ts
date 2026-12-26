import type { Graph } from '../../../../structures/graph/types/graph';
import type { State } from '../../../../structures/state/types/state';
import { failSettlement } from '../errors/failSettlement';
import { exceedsDepth } from './exceedsDepth';

/**
 * End an input whose data needs a deeper form than a recursive declaration may build. Nothing is cut off.
 * @param state - The state inside the input.
 * @param graph - The template that declares the supplied field.
 * @param local - The field in that template.
 * @param depth - The absolute depth of the field.
 * @param value - The supplied value.
 * @throws BudgetError when a declared portion of the value lies past the depth limit.
 */
export function refuseExcessDepth(
  state: State,
  graph: Graph,
  local: number,
  depth: number,
  value: unknown,
): void {
  if (
    state.graph.hasRecursiveLayout &&
    exceedsDepth(graph, local, depth, value)
  )
    failSettlement(state, 'structureLimit');
}
