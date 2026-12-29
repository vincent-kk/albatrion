import type { State } from '../../../../../structures/state/types/state';
import { commit } from '../../../commit';
import { settleWaves } from '../../../wave';
import { markChanged } from '../../../utils/cells/markChanged';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { shiftTemplates } from '../../../utils/install/shiftTemplates';
import { copyItems } from '../../../utils/instances/copyItems';
import { recordArrivals } from '../../../utils/instances/recordArrivals';
import { renumberItems } from '../../../utils/instances/renumberItems';
import { retireItem } from '../../../utils/instances/retireItem';
import { setMembers } from '../../../utils/instances/setMembers';
import { moveShownEnd } from '../../../utils/outputs/moveShownEnd';
import { notifyItems } from '../../../utils/positions/notifyItems';
import { beginOperation } from '../writes/beginOperation';

/**
 * Remove an item from a branch array: the item instance at `index` ends with everything it owns, as one operation that
 * is settled and committed.
 * @param state - The mounted state.
 * @param array - An array occurrence, live or hidden with its rows kept.
 * @param index - An index inside the extent, `0..length-1`.
 * @throws "unsupported: remove index ..." via refuseUnsupported when `index` is outside the extent.
 */
export function removeItem(state: State, array: number, index: number) {
  const count = state.members[array];
  if (!(index >= 0 && index < count))
    refuseUnsupported(`remove index ${index}`);
  beginOperation(state);
  moveShownEnd(state, array, index, -1);
  recordArrivals(state, array, index + 1, -1);
  const list = copyItems(state, array);
  retireItem(state, list.splice(index, 1)[0]);
  setMembers(state, array, count - 1);
  notifyItems(state, array, index, count);
  renumberItems(state, list, index);
  if (state.live[array]) markChanged(state, array);
  shiftTemplates(state, array, index);
  settleWaves(state);
  commit(state);
}
