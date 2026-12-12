import { ARRAY } from '../../../../constants/occurrenceKinds';
import type { Form } from '../../../../types/form';
import { isEmptyOutput } from '../../../../utils/values/isEmptyOutput';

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
  const value = form.published[id];
  if (id === 0) return value;
  const parent = form.parent[id];
  const list = form.published[parent];
  if (form.kind[parent] === ARRAY && Array.isArray(list)) return list[form.pos[id]];
  return isEmptyOutput(value) ? undefined : value;
}
