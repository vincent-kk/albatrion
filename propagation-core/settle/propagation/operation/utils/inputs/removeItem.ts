import { commit } from '../../../commit';
import { ARRAY } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { markChanged } from '../../../utils/cells/markChanged';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { shiftTemplates } from '../../../utils/install/shiftTemplates';
import { checkPrefix } from '../../../utils/instances/checkPrefix';
import { retireItem } from '../../../utils/instances/retireItem';
import { settle } from '../settle';
import { editBareArray } from '../writes/editBareArray';
import { editTerminalList } from '../writes/editTerminalList';

/**
 * Remove an item from a list field: at a branch array the item instance at `index` ends with everything it owns, as
 * one operation that is settled and committed; a bare array or a terminal field edits its stored list.
 * @param form - The mounted form; resets `form.verbRefusal`, which a refused verb sets again.
 * @param array - A live array occurrence, or a terminal field that accepts arrays.
 * @param index - An index inside the extent, `0..length-1`.
 * @throws "unsupported: remove index ..." via refuseUnsupported when `index` is outside the extent of a branch array.
 */
export function removeItem(form: Form, array: number, index: number) {
  form.verbRefusal = null;
  if (form.kind[array] !== ARRAY)
    return editTerminalList(form, array, 'remove', (list) =>
      index >= 0 && index < list.length
        ? list.filter((_, k) => k !== index)
        : null,
    );
  if (form.tmpl[array].template[form.local[array]] === null)
    return editBareArray(form, array, index, false, undefined);
  const list = form.items[array]!;
  if (!(index >= 0 && index < list.length))
    refuseUnsupported(`remove index ${index}`);
  form.operation++;
  form.revision++;
  form.changed.length = 0;
  form.supplied.clear();
  form.error = null;
  form.journal.length = 0;
  form.journal.push(form.items, array, list.slice());
  checkPrefix(form, array, list.length - 1);
  retireItem(form, list.splice(index, 1)[0]);
  for (let k = index; k < list.length; k++) {
    form.journal.push(form.pos, list[k], form.pos[list[k]]);
    form.pos[list[k]] = k;
  }
  markChanged(form, array);
  form.installMark = form.journal.length;
  shiftTemplates(form, array, index);
  settle(form);
  commit(form);
}
