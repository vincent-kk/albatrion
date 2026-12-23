import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { State } from '../../../../../../structures/state/types/state';
import { isEligible } from './isEligible';

/**
 * Tell whether a field is live: its parent is live and admits it, every applied `active` of the field holds and its
 * occurrence is selected (`isEligible`), and no twin declared before it at its address is eligible.
 * @param state - The mounted state; reads `live` and the decided conditions.
 * @param graph - The template graph that declares the field.
 * @param local - The field's local index in the template.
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
  if (up >= 0 && !state.live[up]) return false;
  const routes = state.template[up]?.sourceRoutes?.get(state.local[up]);
  const position = state.pos[instanceMap[local]];
  // A row that ended in this step may still wait for its layout.
  const slot = state.slot[instanceMap[local]];
  if (
    up >= 0 &&
    state.kind[up] === ARRAY &&
    state.items[up]![state.pos[slot]] !== slot
  )
    return false;
  if (
    routes?.admitsChild(
      state.stored[state.slot[up]],
      state.kind[up],
      position,
    ) === false
  )
    return false;
  if (!isEligible(state, graph, local, instanceMap)) return false;
  for (const twin of graph.twinsBefore[local] ?? [])
    if (isEligible(state, graph, twin, instanceMap)) return false;
  return true;
}
