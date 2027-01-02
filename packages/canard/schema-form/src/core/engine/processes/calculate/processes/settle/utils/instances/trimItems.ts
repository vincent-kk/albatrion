import type { State } from '../../../../structures/state/types/state';
import { retireItem } from './retireItem';

/**
 * End the rows of a list from a position on. Those between its value and that position have no value and wait for the next
 * layout step (`SettlementWork.overlongLists`).
 * @param state - The state with the member count of the list set; journals the ended rows.
 * @param array - The list.
 * @param list - Its journaled rows; loses the ended ones.
 * @param keep - The number of rows to keep: those of the value, and those the open layout step chose.
 */
export function trimItems(
  state: State,
  array: number,
  list: number[],
  keep = Math.max(state.members[array], state.work.reaches.get(array) ?? 0),
): void {
  while (list.length > keep) retireItem(state, list.pop()!);
  if (list.length > state.members[array]) state.work.overlongLists.add(array);
  else state.work.overlongLists.delete(array);
}
