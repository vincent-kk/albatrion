import type { Form } from '../../../../structures/state/types/form';
import { journalWrite } from '../journal/journalWrite';

/**
 * Set an array's member count (`Form.members`, MODEL 86): journaled like every persistent write; a change stamps
 * `itemsAt`.
 * @param form - The mounted form; changes `members` and `itemsAt` and appends to the journal.
 * @param array - An array occurrence with an item template.
 * @param count - The new member count, at most the array's item list length.
 */
export function setMembers(form: Form, array: number, count: number) {
  if (form.members[array] === count) return;
  if (form.graph.contractGates) form.markSource(form, form.slot[array]);
  journalWrite(form, form.members, array, form.members[array]);
  form.members[array] = count;
  form.itemsAt[array] = form.operation;
}
