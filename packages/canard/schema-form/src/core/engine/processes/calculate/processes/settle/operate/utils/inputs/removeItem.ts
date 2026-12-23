import { ARRAY_METHOD_REMOVE } from '@/schema-form/core/engine/foundations/constants/arrayMethod';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { readPrefixLength } from '../../../../../structures/state/utils/readings/readPrefixLength';
import { commit } from '../../../commit';
import { markChanged } from '../../../utils/cells/markChanged';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { shiftTemplates } from '../../../utils/install/shiftTemplates';
import { createItem } from '../../../utils/instances/createItem';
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
 * Remove an item from a list field: at a branch array the item instance at `index` ends with everything it owns, as
 * one operation that is settled and committed; a bare array or a terminal field edits its stored list.
 * @param state - The mounted state; resets `state.verbRefusal`, which a refused verb sets again.
 * @param array - A live array occurrence, or a terminal field that accepts arrays.
 * @param index - An index inside the extent, `0..length-1`.
 * @throws "unsupported: remove index ..." via refuseUnsupported when `index` is outside the extent of a branch array.
 */
export function removeItem(state: State, array: number, index: number) {
  state.verbRefusal = null;
  if (state.kind[array] !== ARRAY)
    return editTerminalList(state, array, ARRAY_METHOD_REMOVE, (list) =>
      index >= 0 && index < list.length
        ? list.filter((_, innerIndex) => innerIndex !== index)
        : null,
    );
  if (state.template[array].template[state.local[array]] === null)
    return editBareArray(state, array, index, false, undefined);
  const list = state.items[array]!;
  const count = state.members[array];
  if (!(index >= 0 && index < count))
    refuseUnsupported(`remove index ${index}`);
  beginOperation(state);
  recordArrivals(state, array, index + 1, -1);
  journalWrite(state, state.items, array, list.slice());
  retireItem(state, list.splice(index, 1)[0]);
  setMembers(state, array, count - 1);
  // The last member's place, when it is a prefix place, stays with a fresh instance and no membership.
  const place =
    count - 1 < readPrefixLength(state, array)
      ? createItem(state, array, undefined, undefined, count - 1)
      : -1;
  if (place >= 0) list.splice(count - 1, 0, place);
  notifyItems(state, array, index, count);
  for (let listIndex = index; listIndex < list.length; listIndex++) {
    journalWrite(state, state.pos, list[listIndex], state.pos[list[listIndex]]);
    state.pos[list[listIndex]] = listIndex;
  }
  markChanged(state, array);
  if (place >= 0) state.work.layoutQueue.add(place);
  shiftTemplates(state, array, index);
  settle(state);
  commit(state);
}
