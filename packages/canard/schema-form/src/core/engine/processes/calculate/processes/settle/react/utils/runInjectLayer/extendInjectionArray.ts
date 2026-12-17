import { UNDO } from '../../../constants/journalKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { markChanged } from '../../../utils/cells/markChanged';
import { setStored } from '../../../utils/cells/setStored';
import { createContainers } from '../../../utils/install/createContainers';
import { createItem } from '../../../utils/instances/createItem';
import { setMembers } from '../../../utils/instances/setMembers';
import { journalCall } from '../../../utils/journal/journalCall';
import { notifyItems } from '../../../utils/positions/notifyItems';
import { relive } from '../../../utils/presence/relive';

/**
 * Supply the addressed array position and the intervening positions of this write (MODEL 289).
 * @param form - The form, currently applying the validated write.
 * @param array - Its enclosing array.
 * @param position - The required member index.
 */
export function extendInjectionArray(form: Form, array: number, position: number): void {
  const list = form.items[array]!;
  const length = list.length;
  if (length > position) return;
  journalCall(form, UNDO, () => { form.items[array]!.length = length; });
  setMembers(form, array, position + 1);
  if (!Array.isArray(form.stored[form.slot[array]])) {
    createContainers(form, array);
    setStored(form, form.slot[array], []);
  }
  for (let index = length; index <= position; index++) {
    const item = createItem(form, array, undefined, undefined, index);
    list.push(item);
    relive(form, item);
  }
  notifyItems(form, array, length, position + 1);
  markChanged(form, array);
}
