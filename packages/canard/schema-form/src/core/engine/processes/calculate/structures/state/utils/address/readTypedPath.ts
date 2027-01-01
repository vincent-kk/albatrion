import type { State } from '../../types/state';

/**
 * Read a data address with property names distinguished from array positions.
 * @param state - The state that holds the occurrence.
 * @param id - The occurrence whose path is required.
 * @returns A new sequence of root-relative steps.
 */
export function readTypedPath(state: State, id: number): (string | number)[] {
  const steps: (string | number)[] = [];
  for (let at = id; state.parent[at] >= 0; at = state.parent[at]) {
    const position = state.pos[state.slot[at]];
    steps.push(position >= 0 ? position : state.template[at].key[state.local[at]]);
  }
  return steps.reverse();
}
