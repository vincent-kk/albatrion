import type { State } from '../../../../structures/state/types/state';

/**
 * Note a row that got a value and that only a condition declares: the layout step decides whether a field or the array
 * has the value.
 * @param state - The state; `rows` gains the row.
 * @param row - The representative occurrence of the row.
 */
export function listOpenRow(state: State, row: number): void {
  if (
    state.stored[state.slot[row]] !== undefined &&
    state.selectionAt[row]?.initial.selections.length === 0
  )
    state.work.rows.push(row);
}
