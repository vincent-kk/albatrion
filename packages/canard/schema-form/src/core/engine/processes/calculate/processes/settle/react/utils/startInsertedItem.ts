import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { resolveLiveItem } from '../../../../structures/state/utils/selections/resolveLiveItem';
import { markChanged } from '../../utils/cells/markChanged';
import { setStored } from '../../utils/cells/setStored';
import { solveAgain } from './solveAgain';

/**
 * Start an item that was inserted without a value and took no default as the empty container its selected kinds allow.
 * An item that allows anything beside one container kind stays vacant. Runs after the defaults, because a default of
 * the item or of its children comes first.
 * @param state - The mounted state; stores the item's source, journaled.
 * @param item - The representative occurrence of the inserted item.
 * @param propagate - The Solve step, run when the item started.
 * @throws BudgetError when the Solve exhausts a loop.
 */
export function startInsertedItem(
  state: State,
  item: number,
  propagate: (state: State) => void,
): void {
  const id = resolveLiveItem(state, item);
  if (!state.live[id] || state.stored[state.slot[id]] !== undefined) return;
  const selection = readSelection(state, id);
  const start = selection
    ? selection.emptyStart
    : state.template[id].emptyStart;
  if (start === undefined) return;
  state.revision++;
  setStored(state, state.slot[id], start === OBJECT ? {} : []);
  markChanged(state, id);
  solveAgain(state, propagate);
}
