import { commit } from '../../../commit';
import type { Form } from '../../../types/form';
import { markChanged } from '../../../utils/cells/markChanged';
import { setStored } from '../../../utils/cells/setStored';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { copyValue } from '../../../utils/values/copyValue';
import { settle } from '../settle';

/**
 * Edit the stored source list of a bare array (an array without an item template, whose positions live in its own
 * source) by one insertion or removal, as one operation that is settled and committed.
 * @param form - The mounted form; its journal, error and change lists are reset for the operation.
 * @param array - A live array occurrence without an item template.
 * @param index - An index inside the extent: `0..length` when inserting, `0..length-1` when removing.
 * @param inserting - Whether `value` is inserted at `index` (true) or the element at `index` is removed (false).
 * @param value - The element to insert, as the caller supplied it, copied on entry here; ignored when removing.
 * @throws "unsupported: bare array edit index ..." via refuseUnsupported when `index` is outside the extent.
 */
export function editBareArray(
  form: Form,
  array: number,
  index: number,
  inserting: boolean,
  value: unknown,
) {
  const at = form.slot[array];
  const raw = Array.isArray(form.stored[at])
    ? (form.stored[at] as unknown[]).slice()
    : [];
  if (!(index >= 0 && index <= raw.length - (inserting ? 0 : 1)))
    refuseUnsupported(`bare array edit index ${index}`);
  form.operation++;
  form.revision++;
  form.changed.length = 0;
  form.supplied.clear();
  form.error = null;
  form.journal.length = 0;
  if (inserting) raw.splice(index, 0, copyValue(value));
  else raw.splice(index, 1);
  setStored(form, at, raw);
  markChanged(form, array);
  form.installMark = form.journal.length;
  settle(form);
  commit(form);
}
