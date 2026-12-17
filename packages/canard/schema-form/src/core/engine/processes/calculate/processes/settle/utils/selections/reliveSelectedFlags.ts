import type { Form } from '../../../../structures/state/types/form';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { setFlagAttachment } from './setFlagAttachment';

/**
 * Update presentation attachments when a selected field enters or leaves.
 * @param form - The active Solve.
 * @param id - The field changing liveness.
 * @param live - The field's new liveness.
 */
export function reliveSelectedFlags(form: Form, id: number, live: boolean): void {
  const selection = readSelection(form, id);
  if (!selection) return;
  const current = form.instanceMap[id][selection.field];
  if (current !== id && (live || selection.field >= 0)) return;
  for (const flag of selection.flagCells) setFlagAttachment(form, form.instanceMap[id][flag], live);
}
