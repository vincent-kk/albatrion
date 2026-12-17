import {
  ARRAY_METHOD_REMOVE,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';

import { commit } from '../../../commit';
import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { markChanged } from '../../../utils/cells/markChanged';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { shiftTemplates } from '../../../utils/install/shiftTemplates';
import { createItem } from '../../../utils/instances/createItem';
import { retireItem } from '../../../utils/instances/retireItem';
import { setMembers } from '../../../utils/instances/setMembers';
import { notifyItems } from '../../../utils/positions/notifyItems';
import { relive } from '../../../utils/presence/relive';
import { readPrefixLength } from '../../../../../structures/state/utils/readings/readPrefixLength';
import { settle } from '../settle';
import { beginOperation } from '../writes/beginOperation';
import { editBareArray } from '../writes/editBareArray';
import { editTerminalList } from '../writes/editTerminalList';
import { journalWrite } from '../../../utils/journal/journalWrite';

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
    return editTerminalList(form, array, ARRAY_METHOD_REMOVE, (list) =>
      index >= 0 && index < list.length
        ? list.filter((_, innerIndex) => innerIndex !== index)
        : null,
    );
  if (form.template[array].template[form.local[array]] === null)
    return editBareArray(form, array, index, false, undefined);
  const list = form.items[array]!;
  const count = form.members[array];
  if (!(index >= 0 && index < count))
    refuseUnsupported(`remove index ${index}`);
  beginOperation(form);
  journalWrite(form, form.items, array, list.slice());
  retireItem(form, list.splice(index, 1)[0]);
  setMembers(form, array, count - 1);
  // MODEL 86, 397: the last member's place, when it is a prefix place, stays with a fresh instance and no membership.
  const place =
    count - 1 < readPrefixLength(form, array)
      ? createItem(form, array, undefined, undefined, count - 1)
      : -1;
  if (place >= 0) list.splice(count - 1, 0, place);
  notifyItems(form, array, index, count);
  for (let listIndex = index; listIndex < list.length; listIndex++) {
    journalWrite(form, form.pos, list[listIndex], form.pos[list[listIndex]]);
    form.pos[list[listIndex]] = listIndex;
  }
  markChanged(form, array);
  if (place >= 0) relive(form, place);
  form.installMark = form.journalKind.length;
  shiftTemplates(form, array, index);
  settle(form);
  commit(form);
}
