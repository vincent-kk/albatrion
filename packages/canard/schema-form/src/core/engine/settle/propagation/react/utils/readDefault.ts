import { readSelection } from '../../utils/selections/readSelection';
import type { Form } from '../../types/form';

/**
 * Selects the default of a field: its group's element while the group's active gate holds, else its own.
 * @param form - The mounted form; its solved gate values are read.
 * @param id - A field occurrence.
 * @returns The default value, or undefined when the field has none.
 */
export function readDefault(form: Form, id: number): unknown {
  const T = form.tmpl[id];
  const l = form.local[id];
  if (T.selections?.has(l)) return readSelection(form, id)?.default;
  const gd = T.groupDefault[l];
  if (gd !== null && (gd[0] < 0 || form.solved[form.inst[id][gd[0]]] === true))
    return gd[1];
  return T.defaults[l];
}
