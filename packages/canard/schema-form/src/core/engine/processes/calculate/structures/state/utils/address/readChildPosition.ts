import type { State } from '../../types/state';

/**
 * Read the place of a field among the children of its parent. A recursive property stays in the graph of its parent, so it
 * has its place there whether it has opened or not. The answer holds for a field that left as well, when its parent has
 * another kind by then.
 * @param state - The mounted layout.
 * @param at - A field below the root.
 * @returns The position of a row, or the authored order of a named child.
 */
export function readChildPosition(state: State, at: number): number {
  const position = state.pos[state.slot[at]];
  return position >= 0 ? position : state.local[at];
}
