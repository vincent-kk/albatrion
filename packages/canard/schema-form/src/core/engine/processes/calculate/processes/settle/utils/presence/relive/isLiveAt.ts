import type { State } from '../../../../../structures/state/types/state';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { SUPPLIED_RECURSIVE_DEPTH } from '../../../constants/suppliedRecursiveDepth';
import { isEligible } from '../isEligible';

/**
 * Tell whether a field is live: its parent is live and admits it, every applied `active` of the field holds and its
 * occurrence is selected (`isEligible`), and no twin declared before it at its address is eligible.
 * @param state - The mounted state; reads `live` and the solved gate values.
 * @param graph - The template graph that declares the field.
 * @param local - The field's local index in `T`.
 * @param instanceMap - The field's instance map, from local index to occurrence id.
 * @param up - The field's parent occurrence, or a negative id at the root.
 * @returns Whether the field is live.
 */
export function isLiveAt(
  state: State,
  graph: Graph,
  local: number,
  instanceMap: number[],
  up: number,
): boolean {
  if (state.graph.hasRecursiveLayout && state.depth[instanceMap[local]] > SUPPLIED_RECURSIVE_DEPTH) return false;
  const routes = state.template[up]?.sourceRoutes?.get(state.local[up]);
  const denied = routes?.admitsChild(state.stored[state.slot[up]], state.kind[up], state.pos[instanceMap[local]]) === false;
  let on = (up < 0 || state.live[up] && !denied) && isEligible(state, graph, local, instanceMap);
  const before = graph.twinsBefore[local];
  if (on && before !== null)
    for (let beforeIndex = 0; beforeIndex < before.length; beforeIndex++)
      if (isEligible(state, graph, before[beforeIndex], instanceMap)) on = false;
  return on;
}
