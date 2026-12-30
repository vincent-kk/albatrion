import type { State } from '../../../../structures/state/types/state';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { holdRow } from '../install/holdRow';

/**
 * Note a row that got a value and that only a condition declares: the layout step decides whether a field or the array
 * has the value.
 * @param state - The state; `rows` gains the row.
 * @param row - The representative occurrence of the row.
 * @param isLoaded - Whether a load brings the row. No condition is decided for it then, whatever a row that stands there already
 *   has selected before.
 */
export function listOpenRow(state: State, row: number, isLoaded = false): void {
  const value = state.stored[state.slot[row]];
  if (
    value === undefined ||
    state.selectionAt[row]?.initial.selections.length !== 0
  )
    return;
  state.work.rows.add(row);
  if (isLoaded || readSelection(state, row)?.selections.length === 0)
    holdRow(state, row, value);
}
