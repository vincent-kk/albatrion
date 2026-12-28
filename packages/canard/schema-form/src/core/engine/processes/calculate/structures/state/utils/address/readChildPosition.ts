import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { State } from '../../types/state';

/**
 * Read the place of a field among the children of its parent. A property that opened a recursive region is the first
 * coordinate of that region, so its place is the one its parent's declaration gives its name.
 * @param state - The mounted layout.
 * @param at - A field below the root.
 * @returns The position of a row, or the authored order of a named child.
 */
export function readChildPosition(state: State, at: number): number {
  const up = state.parent[at];
  if (state.kind[up] === ARRAY) return state.pos[state.slot[at]];
  const local = state.local[at];
  if (state.instanceMap[at] === state.contentMap[up]) return local;
  const named = state.contentTemplate[up].childByKey[state.contentLocal[up]];
  return named?.get(state.template[at].key[local])?.[0] ?? local;
}
