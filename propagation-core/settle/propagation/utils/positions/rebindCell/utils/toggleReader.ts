import { UNDO } from '../../../../constants/journalKinds';
import type { Form } from '../../../../types/form';
import { journalCall } from '../../../journal/journalCall';

/**
 * Register a position cell as a reader of its target `q` (`ext(q)`, rule P1a R3), or remove it; journaled by its
 * inverse, which also restores an absent registration set. The target's `setLeaf` and `relive` then queue the cell
 * through `enqueueReaders`.
 * @param form - The form; changes `extReaders` of `q` and appends one journal entry.
 * @param q - The target occurrence.
 * @param cell - The position cell.
 * @param isOn - True to register, false to remove.
 */
export function toggleReader(form: Form, q: number, cell: number, isOn: boolean): void {
  const had = form.extReaders[q];
  const set = (form.extReaders[q] ??= new Set());
  if (isOn) set.add(cell);
  else set.delete(cell);
  journalCall(form, UNDO, () => (isOn ? set.delete(cell) : set.add(cell), (form.extReaders[q] = had)));
}
