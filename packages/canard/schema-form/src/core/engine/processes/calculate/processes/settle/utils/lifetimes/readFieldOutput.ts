import { ARRAY, VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { isEmptyOutput } from '../../../../structures/state/utils/values/isEmptyOutput';

/**
 * Read a field's output as it appears in its parent's published output (MODEL 140; the product's `outputValue`): an
 * item's is its entry in the array's output, so a position with no accepted value reads the placeholder there (`null`
 * for a leaf item, `{}` or `[]` for a container item) and an empty container or `''` item reads its entry too; the
 * root's is its published value; any other field's is its published value with an empty container or `''` omitted.
 * @param form - The core state at a boundary (`published` holds the last commit's values); read only.
 * @param id - A live field occurrence.
 * @returns The output, the same object the parent's output holds for an item.
 */
export function readFieldOutput(form: Form, id: number): unknown {
  if (form.kind[id] === VIRTUAL) return undefined;
  const parent = form.parent[id];
  if (form.kind[parent] === ARRAY) {
    const value = form.published[parent];
    const list = form.template[parent].trimmedOutputs?.get(form.local[parent])?.(value) ?? value;
    if (Array.isArray(list)) return list[form.pos[form.slot[id]]];
  }
  const local = form.published[id];
  const value = form.template[id].trimmedOutputs?.get(form.local[id])?.(local) ?? local;
  return id !== 0 && isEmptyOutput(value) ? undefined : value;
}
