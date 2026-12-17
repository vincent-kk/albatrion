import type { Form } from '../../types/form';
import { readSelection } from './readSelection';

/**
 * Resolve a selected address to the occurrence reading it now.
 * @param form - The mounted form.
 * @param id - A representative field at the address.
 * @returns The currently live twin, or -1 while the address is inactive.
 */
export function findLiveTwin(form: Form, id: number): number {
  if (form.live[id]) return id;
  const choice = readSelection(form, id);
  const twin = choice && choice.field >= 0 ? form.instanceMap[id][choice.field] : -1;
  return form.live[twin] ? twin : -1;
}
