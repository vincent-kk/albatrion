import { UNDO } from '../../../constants/journalKinds';
import type { State } from '../../../../../structures/state/types/state';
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
 * @param state - The state, currently applying the validated write.
 * @param array - Its enclosing array.
 * @param position - The required member index.
 */
export function extendInjectionArray(state: State, array: number, position: number): void {
  const list = state.items[array]!;
  const length = list.length;
  if (length > position) return;
  journalCall(state, UNDO, () => { state.items[array]!.length = length; });
  setMembers(state, array, position + 1);
  if (!Array.isArray(state.stored[state.slot[array]])) {
    createContainers(state, array);
    setStored(state, state.slot[array], []);
  }
  for (let index = length; index <= position; index++) {
    const item = createItem(state, array, undefined, undefined, index);
    list.push(item);
    relive(state, item);
  }
  notifyItems(state, array, length, position + 1);
  markChanged(state, array);
}
