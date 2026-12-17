import type { State } from '../../types/state';

/**
 * Tell whether an occurrence is an ancestor-or-self of another.
 * @param state - The core state.
 * @param id - The occurrence tested.
 * @param ancestor - The occurrence that may hold it.
 * @returns Whether the occurrence is at or below the ancestor.
 */
export function isWithin(state: Pick<State, 'parent'>, id: number, ancestor: number): boolean {
  for (let at = id; at >= 0; at = state.parent[at]) if (at === ancestor) return true;
  return false;
}
