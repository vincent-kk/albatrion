import type { State } from '../../types/state';
import { readChildPosition } from './readChildPosition';

/**
 * Describe a binding's current layout order, by authored child ordinal and numeric item position.
 * @param state - The completed layout.
 * @param id - The occurrence whose key is needed.
 * @returns A root-first key whose prefix precedes its descendants.
 */
export function readRecursiveLayoutKey(state: State, id: number): number[] {
  const key: number[] = [];
  for (let at = id; state.parent[at] >= 0; at = state.parent[at])
    key.push(readChildPosition(state, at));
  return key.reverse();
}
