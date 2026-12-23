import { ARRAY_METHOD_INSERT } from '@/schema-form/core/engine/foundations/constants/arrayMethod';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import type { State } from '../../../../../structures/state/types/state';
import { copyOnEntry } from '../../../../../structures/state/utils/values/copyOnEntry';
import { commit } from '../../../commit';
import { markChanged } from '../../../utils/cells/markChanged';
import { setStored } from '../../../utils/cells/setStored';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { createContainers } from '../../../utils/install/createContainers';
import { installAlternateLayouts } from '../../../utils/install/installValue/installAlternateLayouts';
import { refuseExcessDepth } from '../../../utils/install/refuseExcessDepth';
import { shiftTemplates } from '../../../utils/install/shiftTemplates';
import { createItem } from '../../../utils/instances/createItem';
import { enterRow } from '../../../utils/instances/enterRow';
import { readItemTemplate } from '../../../utils/instances/readItemTemplate';
import { recordArrivals } from '../../../utils/instances/recordArrivals';
import { retireItem } from '../../../utils/instances/retireItem';
import { setMembers } from '../../../utils/instances/setMembers';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { notifyItems } from '../../../utils/positions/notifyItems';
import { settle } from '../settle';
import { beginOperation } from '../writes/beginOperation';
import { editBareArray } from '../writes/editBareArray';
import { editTerminalList } from '../writes/editTerminalList';

/**
 * Insert an item into a list field at `index`: at a branch array a fresh item instance enters as one operation that
 * is settled and committed, and the other items keep theirs; a bare array or a terminal field edits its stored list.
 * @param state - The mounted state; resets `state.verbRefusal`, which a refused verb sets again, and at a branch array sets
 *   `state.refusedInput` to whether the value was refused as cyclic (then nothing changes).
 * @param array - A live array occurrence, or a terminal field that accepts arrays.
 * @param index - An index inside the extent, `0..length` (the end included).
 * @param value - The item as the caller supplied it, copied on entry by the installation; undefined inserts
 *   an item that takes its defaults, else starts empty or vacant by its kinds (`startInsertedItem`).
 * @returns The new item's occurrence at a branch array; `null` when the list is bare, the field is terminal or the
 *   value was refused.
 * @throws BudgetError when the value reaches past the depth limit.
 * @throws "unsupported: insert index ..." via refuseUnsupported when `index` is outside the extent.
 */
export function insertItem(
  state: State,
  array: number,
  index: number,
  value: unknown,
): number | null {
  state.verbRefusal = null;
  if (state.kind[array] !== ARRAY) {
    editTerminalList(state, array, ARRAY_METHOD_INSERT, (list) =>
      index >= 0 && index <= list.length
        ? [...list.slice(0, index), value, ...list.slice(index)]
        : null,
    );
    return null;
  }
  if (state.template[array].template[state.local[array]] === null) {
    editBareArray(state, array, index, true, value);
    return null;
  }
  const list = state.items[array]!;
  const count = state.members[array];
  if (!(index >= 0 && index <= count))
    refuseUnsupported(`insert index ${index}`);
  // A value holding a container that is its own ancestor refuses the whole input; nothing changes.
  const copied = copyOnEntry(value, []);
  state.refusedInput = copied === CYCLIC;
  if (state.refusedInput) return null;
  beginOperation(state);
  refuseExcessDepth(
    state,
    readItemTemplate(state, array, index),
    0,
    state.depth[array] + 1,
    copied,
  );
  const occupant = index < count ? list[index] : undefined;
  recordArrivals(state, array, index, 1);
  journalWrite(state, state.items, array, list.slice());
  setMembers(state, array, count + 1);
  const id = createItem(state, array, copied, value, index);
  // An array whose own source is not an array gets an array source here, and its object ancestors get containers as
  // for a write below them.
  if (!Array.isArray(state.stored[state.slot[array]])) {
    createContainers(state, array);
    setStored(state, state.slot[array], []);
    if (state.selectionAt[array]) installAlternateLayouts(state, array, []);
  }
  // The vacated prefix place the edit shifts a value into starts a fresh instance there.
  if (count < list.length) retireItem(state, list.splice(count, 1)[0]);
  list.splice(index, 0, id);
  notifyItems(state, array, index, count + 1);
  // Renumber the items from the edit point; the old positions are journaled for undo.
  for (let listIndex = index; listIndex < list.length; listIndex++) {
    journalWrite(state, state.pos, list[listIndex], state.pos[list[listIndex]]);
    state.pos[list[listIndex]] = listIndex;
  }
  markChanged(state, array);
  if (copied === undefined) {
    state.work.layoutQueue.add(id);
    state.work.insertedItem = id;
  } else enterRow(state, id, occupant);
  shiftTemplates(state, array, index + 1);
  settle(state);
  commit(state);
  return id;
}
