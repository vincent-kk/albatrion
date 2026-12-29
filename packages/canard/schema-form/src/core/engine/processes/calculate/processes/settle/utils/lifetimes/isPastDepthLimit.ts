import type { State } from '../../../../structures/state/types/state';
import { RECURSION_DEPTH_LIMIT } from '../../constants/structureLimit';

/**
 * Tell whether a field lies deeper than a recursion may reach. Only a field that deep asks whether it stands in an instance of a
 * template that repeats, or below one; the place decides, because a list outside of the recursion can share its template.
 * @param state - The mounted state.
 * @param id - A field or virtual group.
 */
export function isPastDepthLimit(state: State, id: number): boolean {
  if (state.depth[id] <= RECURSION_DEPTH_LIMIT) return false;
  // Coordinate 0 of an instance is the row it was made for, and the list stands above that.
  for (let at = id; at >= 0; at = state.parent[state.instanceMap[at][0]])
    if (state.template[at].repeats) return true;
  return false;
}
