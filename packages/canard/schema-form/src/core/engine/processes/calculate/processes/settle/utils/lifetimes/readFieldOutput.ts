import { ARRAY, VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { isEmptyOutput } from '../../../../../../foundations/utils/projection/isEmptyOutput';

/**
 * Read a field's output as it appears in its parent's published output (MODEL 140; the product's `outputValue`): an
 * item's is its entry in the array's output, so a position with no accepted value reads the placeholder there (`null`
 * for a leaf item, `{}` or `[]` for a container item) and an empty container or `''` item reads its entry too; the
 * root's is its published value; any other field's is its published value with an empty container or `''` omitted.
 * @param state - The core state at a boundary (`published` holds the last commit's values); read only.
 * @param id - A live field occurrence.
 * @returns The output, the same object the parent's output holds for an item.
 */
export function readFieldOutput(state: State, id: number): unknown {
  if (state.kind[id] === VIRTUAL) return undefined;
  const parent = state.parent[id];
  if (state.kind[parent] === ARRAY) {
    const value = state.published[parent];
    const list = state.template[parent].trimmedOutputs?.get(state.local[parent])?.(value) ?? value;
    if (Array.isArray(list)) return list[state.pos[state.slot[id]]];
  }
  const local = state.published[id];
  const value = state.template[id].trimmedOutputs?.get(state.local[id])?.(local) ?? local;
  return id !== 0 && isEmptyOutput(value) ? undefined : value;
}
