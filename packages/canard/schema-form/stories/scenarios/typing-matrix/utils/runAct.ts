import { type FormHandle, isArrayNode } from '../../../../src';
import type { ActName } from '../types';
import { findInput } from './findInput';

/**
 * Apply one public Form operation without clicking or assigning a DOM value.
 * @param form - Mounted Form handle.
 * @param root - Root containing the input for a writeEqual operation.
 * @param name - A named operation in the cell steps.
 */
export function runAct(
  form: FormHandle,
  root: HTMLElement,
  name: ActName,
): void {
  if (name === 'reset') {
    form.reset();
    return;
  }
  if (name === 'writeEqual' || name === 'writeOther') {
    const field = form.findNode('/t');
    if (!field) throw new Error('The write needs a live /t field');
    const input = findInput(root, '/t');
    if (name === 'writeEqual' && !input)
      throw new Error('The equal write needs a rendered /t input');
    field.setValue(name === 'writeEqual' ? input?.value : 'elsewhere');
    return;
  }
  const rows = form.findNode('/rows');
  if (!isArrayNode(rows))
    throw new Error('The array act needs a live /rows field');
  if (name === 'unshift') rows.insert(0, 'new');
  else if (name === 'removeOther') rows.remove(0);
  else rows.batch(() => rows.insert(0, rows.remove(1)));
}
