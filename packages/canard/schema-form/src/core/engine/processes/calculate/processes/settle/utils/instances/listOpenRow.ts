import type { State } from '../../../../structures/state/types/state';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { holdRow } from '../install/holdRow';

/**
 * Note a row that got a value and that only a condition declares: the layout step decides whether a field or the array
 * has the value.
 * @param state - The state; `rows` gains the row.
 * @param row - The representative occurrence of the row.
 */
export function listOpenRow(state: State, row: number): void {
  const value = state.stored[state.slot[row]];
  if (
    value === undefined ||
    state.selectionAt[row]?.initial.selections.length !== 0
  )
    return;
  state.work.rows.add(row);
  if (readSelection(state, row)?.selections.length === 0)
    holdRow(state, row, value);
}
