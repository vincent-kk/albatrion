import type { State } from '../../types/state';

/**
 * Read the place of a field among the children of its parent. A property that opened a recursive region is the first
 * coordinate of that region, so its place is the one its parent's declaration gives its name. The answer holds for a field
 * that left as well, when its parent has another kind by then.
 * @param state - The mounted layout.
 * @param at - A field below the root.
 * @returns The position of a row, or the authored order of a named child.
 */
export function readChildPosition(state: State, at: number): number {
  const position = state.pos[state.slot[at]];
  if (position >= 0) return position;
  const up = state.parent[at];
  const local = state.local[at];
  if (state.instanceMap[at] === state.contentMap[up]) return local;
  const named = state.contentTemplate[up].childByKey[state.contentLocal[up]];
  return named?.get(state.template[at].key[local])?.[0] ?? local;
}
