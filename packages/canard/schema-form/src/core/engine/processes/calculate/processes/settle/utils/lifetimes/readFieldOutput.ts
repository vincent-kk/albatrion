import { ARRAY, VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { projectOutput } from '../../../../structures/state/utils/readings/projectOutput';
import { readView } from '../../../../structures/state/utils/readings/readView';

/**
 * Read a field's output as it appears in its parent's published output: an item's is its entry in the array's output,
 * undefined at a vacant or trimmed position; any other field's is its published value, undefined where the output
 * omits it.
 * @param state - The core state at a boundary (`published` holds the last commit's values); read only.
 * @param id - A live field occurrence.
 * @returns The output, the same object the parent's output holds for an item.
 */
export function readFieldOutput(state: State, id: number): unknown {
  if (state.kind[id] === VIRTUAL) return undefined;
  const parent = state.parent[id];
  if (state.kind[parent] === ARRAY) {
    const value = state.published[parent];
    const list = projectOutput(state, parent, value);
    if (Array.isArray(list)) return list[state.pos[state.slot[id]]];
  }
  return readView(state, id, state.published[id]);
}
