import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { State } from '../../types/state';

/**
 * Read a data address with property names distinguished from array positions (MODEL 293).
 * @param state - The state that holds the occurrence.
 * @param id - The occurrence whose path is required.
 * @returns A new sequence of root-relative steps.
 */
export function readTypedPath(state: State, id: number): (string | number)[] {
  const steps: (string | number)[] = [];
  for (let at = id; state.parent[at] >= 0; at = state.parent[at]) {
    const parent = state.parent[at];
    const step = state.kind[parent] === ARRAY ? state.pos[at] : state.template[at].key[state.local[at]];
    steps.push(step);
  }
  return steps.reverse();
}
