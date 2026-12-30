import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import type { State } from '../../../../../structures/state/types/state';
import { copyOnEntry } from '../../../../../structures/state/utils/values/copyOnEntry';
import { commit } from '../../../commit';
import { settleWaves } from '../../../wave';
import { markChanged } from '../../../utils/cells/markChanged';
import { setStored } from '../../../utils/cells/setStored';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { askLayout } from '../../../utils/install/askLayout';
import { createContainers } from '../../../utils/install/createContainers';
import { installAt } from '../../../utils/install/installAt';
import { installAlternateLayouts } from '../../../utils/install/installValue/installAlternateLayouts';
import { shiftTemplates } from '../../../utils/install/shiftTemplates';
import { copyItems } from '../../../utils/instances/copyItems';
import { createItem } from '../../../utils/instances/createItem';
import { enterRow } from '../../../utils/instances/enterRow';
import { recordArrivals } from '../../../utils/instances/recordArrivals';
import { renumberItems } from '../../../utils/instances/renumberItems';
import { setMembers } from '../../../utils/instances/setMembers';
import { notifyItems } from '../../../utils/positions/notifyItems';
import { beginOperation } from '../writes/beginOperation';

/**
 * Insert an item into a branch array at `index`: a fresh item instance enters as one operation that is settled and
 * committed, and the other items keep theirs. A field that takes an object too and shows no list becomes one first.
 * @param state - The mounted state; sets `state.refusedInput` to whether the value was refused as cyclic (then nothing
 *   changes).
 * @param array - An array occurrence, live or hidden with its rows kept, or a live one that takes an object too.
 * @param index - An index inside the extent, `0..length` (the end included).
 * @param value - The item as the caller supplied it, copied on entry by the installation; undefined inserts
 *   an item that takes its defaults, else starts empty or vacant by its kinds (`startInsertedItem`).
 * @returns The new item's occurrence, or `null` when the value was refused.
 * @throws BudgetError when the form does not settle or shows a field past the depth limit.
 * @throws "unsupported: insert index ..." via refuseUnsupported when `index` is outside the extent.
 */
export function insertItem(
  state: State,
  array: number,
  index: number,
  value: unknown,
): number | null {
  const count = state.members[array];
  if (!(index >= 0 && index <= count))
    refuseUnsupported(`insert index ${index}`);
  // A value holding a container that is its own ancestor refuses the whole input; nothing changes.
  const copied = copyOnEntry(value, []);
  state.refusedInput = copied === CYCLIC;
  if (state.refusedInput) return null;
  beginOperation(state);
  if (state.kind[array] !== ARRAY) installAt(state, array, [], 'input');
  const occupant = index < count ? state.items[array]![index] : undefined;
  recordArrivals(state, array, index, 1);
  const list = copyItems(state, array);
  setMembers(state, array, count + 1);
  const id = createItem(state, array, copied, value, index);
  // An array whose own source is not an array gets an array source here, and its object ancestors get containers as
  // for a write below them.
  if (!Array.isArray(state.stored[state.slot[array]])) {
    createContainers(state, array);
    if (state.selectionAt[array]) askLayout(state, array, []);
    setStored(state, state.slot[array], []);
    if (state.selectionAt[array]) installAlternateLayouts(state, array, [], 'input');
  }
  list.splice(index, 0, id);
  notifyItems(state, array, index, count + 1);
  renumberItems(state, list, index);
  if (state.live[array]) markChanged(state, array);
  if (copied === undefined) {
    state.work.layoutQueue.add(id);
    state.work.insertedItem = id;
  } else enterRow(state, id, occupant);
  shiftTemplates(state, array, index + 1);
  settleWaves(state);
  commit(state);
  return id;
}
