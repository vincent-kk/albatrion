import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { State } from '../../types/state';

/**
 * Read the place of a field among the children of its parent. A recursive property stays in the graph of its parent, so it
 * has its place there whether it has opened or not.
 * @param state - The mounted layout.
 * @param at - A field below the root.
 * @returns The position of a row, or the authored order of a named child.
 */
export const readChildPosition = (state: State, at: number): number =>
  state.kind[state.parent[at]] === ARRAY
    ? state.pos[state.slot[at]]
    : state.local[at];
