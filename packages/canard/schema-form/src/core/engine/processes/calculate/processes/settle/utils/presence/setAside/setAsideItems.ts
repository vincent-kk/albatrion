import type { Aside } from '../../../../../structures/state/types/aside';
import type { Form } from '../../../../../structures/state/types/form';
import { setMembers } from '../../instances/setMembers';
import { journalWrite } from '../../journal/journalWrite';

/**
 * Hold a replaced array's membership until the operation commits a type (MODEL 84).
 * @param form - The mounted form and operation journal.
 * @param id - The array occurrence.
 * @param aside - Its address's pending type replacement.
 */
export function setAsideItems(form: Form, id: number, aside: Aside): void {
  const items = form.items[id]!;
  if (!items.length || id === aside.entering && form.supplied.has(form.slot[id])) return;
  (aside.arrays ??= []).push([id, items, form.members[id]]);
  journalWrite(form, form.items, id, items);
  form.items[id] = [];
  setMembers(form, id, 0);
}
