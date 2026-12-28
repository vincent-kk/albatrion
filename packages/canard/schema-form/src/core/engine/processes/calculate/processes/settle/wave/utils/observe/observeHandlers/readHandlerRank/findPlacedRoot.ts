import type { State } from '../../../../../../../structures/state/types/state';

/**
 * Find the root of the innermost template around a field that stands at several places.
 * @param state - The mounted layout.
 * @param owner - The field, which can be that root.
 * @returns The occurrence, or -1 when every template around the field has one place.
 */
export function findPlacedRoot(state: State, owner: number): number {
  for (let at = owner; at >= 0; ) {
    const root = state.instanceMap[at][0];
    if (state.template[at].hasSeveralPlaces) return root;
    at = state.parent[root];
  }
  return -1;
}
