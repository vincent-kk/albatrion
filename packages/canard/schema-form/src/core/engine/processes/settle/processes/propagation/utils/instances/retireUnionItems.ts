import type { Form } from '../../../../structures/state/types/form';
import { retireItem } from './retireItem';
import { setMembers } from './setMembers';
import { journalWrite } from '../journal/journalWrite';
import { notifyItems } from '../positions/notifyItems';

/**
 * End the array route's membership when its own source changes to a different route (MODEL 84, 280).
 * @param form - The working form and its rollback journal.
 * @param id - The owner whose former array membership is replaced.
 */
export function retireUnionItems(form: Form, id: number): void {
  const before = form.items[id]!;
  if (!before.length) return;
  setMembers(form, id, 0);
  journalWrite(form, form.items, id, before);
  form.items[id] = [];
  for (const child of before) retireItem(form, child);
  notifyItems(form, id, 0, before.length, before);
}
