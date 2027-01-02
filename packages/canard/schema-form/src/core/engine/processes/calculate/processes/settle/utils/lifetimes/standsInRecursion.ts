import type { State } from '../../../../structures/state/types/state';

/**
 * Tell whether a field stands in an instance of a template that repeats, or below one. The place decides, because a list outside
 * of the recursion can share its template. Only a field deeper than `RECURSION_DEPTH_LIMIT` asks: every field that appears
 * compares its depth itself, so that a form without such a field makes no call.
 * @param state - The mounted state.
 * @param id - A field or virtual group.
 */
export function standsInRecursion(state: State, id: number): boolean {
  // Coordinate 0 of an instance is the row it was made for, and the list stands above that.
  for (let at = id; at >= 0; at = state.parent[state.instanceMap[at][0]])
    if (state.template[at].isRecursive) return true;
  return false;
}
