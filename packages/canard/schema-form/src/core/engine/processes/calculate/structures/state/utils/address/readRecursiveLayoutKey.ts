import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { State } from '../../types/state';

/**
 * Describe a binding's current layout order, by authored child ordinal and numeric item position (MODEL 289).
 * @param state - The completed layout.
 * @param id - The occurrence whose key is needed.
 * @returns A root-first key whose prefix precedes its descendants.
 */
export function readRecursiveLayoutKey(state: State, id: number): number[] {
  const key: number[] = [];
  for (let at = id; state.parent[at] >= 0; at = state.parent[at]) {
    const up = state.parent[at];
    if (state.kind[up] === ARRAY) key.push(state.pos[at]);
    else {
      const name = state.template[at].key[state.local[at]];
      key.push(state.template[up].childByKey[state.local[up]]?.get(name)?.[0] ?? state.local[at]);
    }
  }
  return key.reverse();
}
