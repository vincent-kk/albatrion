import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import type { Form } from '../../../../structures/state/types/form';

/**
 * Selects the default of a field: its group's element while the group's active gate holds, else its own.
 * @param form - The mounted form; its solved gate values are read.
 * @param id - A field occurrence.
 * @returns The default value, or undefined when the field has none.
 */
export function readDefault(form: Form, id: number): unknown {
  const template = form.template[id];
  const localIndex = form.local[id];
  if (template.selections?.has(localIndex)) return readSelection(form, id)?.default;
  const gd = template.groupDefault[localIndex];
  if (gd !== null && (gd[0] < 0 || form.solved[form.instanceMap[id][gd[0]]] === true))
    return gd[1];
  return template.defaults[localIndex];
}
