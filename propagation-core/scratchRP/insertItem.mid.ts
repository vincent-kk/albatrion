import { commit } from '../../../commit';
import { ARRAY } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { markChanged } from '../../../utils/cells/markChanged';
import { setStored } from '../../../utils/cells/setStored';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { createContainers } from '../../../utils/install/createContainers';
import { shiftTemplates } from '../../../utils/install/shiftTemplates';
import { createItem } from '../../../utils/instances/createItem';
import { relive } from '../../../utils/presence/relive';
import { settle } from '../settle';
import { editBareArray } from '../writes/editBareArray';
import { editTerminalList } from '../writes/editTerminalList';

/**
 * Insert an item into a list field at `index`: at a branch array a fresh item instance enters as one operation that
 * is settled and committed, and the other items keep theirs; a bare array or a terminal field edits its stored list.
 * @param form - The mounted form; resets `form.verbRefusal`, which a refused verb sets again.
 * @param array - A live array occurrence, or a terminal field that accepts arrays.
 * @param index - An index inside the extent, `0..length` (the end included).
 * @param value - The item as the caller supplied it, copied on entry by the installation.
 * @returns The new item's occurrence at a branch array; `null` when the list is bare or the field is terminal.
 * @throws "unsupported: insert index ..." via refuseUnsupported when `index` is outside the extent.
 */
export function insertItem(
  form: Form,
  array: number,
  index: number,
  value: unknown,
): number | null {
  form.verbRefusal = null;
  if (form.kind[array] !== ARRAY) {
    editTerminalList(form, array, 'insert', (list) =>
      index >= 0 && index <= list.length
        ? [...list.slice(0, index), value, ...list.slice(index)]
        : null,
    );
    return null;
  }
  if (form.tmpl[array].template[form.local[array]] === null) {
    editBareArray(form, array, index, true, value);
    return null;
  }
  const list = form.items[array]!;
  if (!(index >= 0 && index <= list.length))
    refuseUnsupported(`insert index ${index}`);
  form.operation++;
  form.revision++;
  form.changed.length = 0;
  form.supplied.clear();
  form.error = null;
  form.journal.length = 0;
  form.journal.push(form.items, array, list.slice());
  const id = createItem(form, array, value, value, index);
  // MODEL 84: every install that sets a slot's own source, an array verb included, "replaces that one thing and
  // leaves no envelope of another kind"; so an array whose own source is not an array gets an array source here, and
  // its object ancestors get containers as for a write below them (MODEL 279).
  if (!Array.isArray(form.stored[form.slot[array]])) {
    createContainers(form, array);
    setStored(form, form.slot[array], []);
  }
  list.splice(index, 0, id);
  // Renumber the items from the edit point; the old positions are journaled for undo.
  for (let k = index; k < list.length; k++) {
    form.journal.push(form.pos, list[k], form.pos[list[k]]);
    form.pos[list[k]] = k;
  }
  markChanged(form, array);
  form.installMark = form.journal.length;
  relive(form, id);
  shiftTemplates(form, array, index + 1);
  settle(form);
  commit(form);
  return id;
}
