import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { markChanged } from '../../../utils/cells/markChanged';
import { setStored } from '../../../utils/cells/setStored';

/**
 * Start a row that was inserted without a value and took no default, neither its own nor one of its children, as the
 * empty container its selected kinds allow. A row that allows anything beside one container kind stays vacant.
 * @param state - The state after the defaults of the inserted row; clears `insertedItem`.
 */
export function startInsertedItem(state: State): void {
  if (state.work.insertedItem === undefined) return;
  const id = resolveLiveItem(state, state.work.insertedItem);
  state.work.insertedItem = undefined;
  if (!state.live[id] || state.stored[state.slot[id]] !== undefined) return;
  const selection = readSelection(state, id);
  const start = selection
    ? selection.emptyStart
    : state.template[id].emptyStart;
  if (start === undefined) return;
  setStored(state, state.slot[id], start === OBJECT ? {} : []);
  markChanged(state, id);
}
