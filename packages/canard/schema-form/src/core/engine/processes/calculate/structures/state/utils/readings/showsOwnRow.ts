import type { FormReading } from '../../types/formReading';
import { readSelection } from '../selections/readSelection';

/**
 * Tell whether a row that shows no field shows the value stored at it as the array's own. It does once the array holds
 * it, and before that while the open layout step has yet to decide who has a value it just got, unless a declaration was
 * in effect there. What a field left behind is its original, which nothing shows.
 * @param state - The form; reads the rows that got a value and the declarations in effect.
 * @param row - An occurrence of the row, not live.
 * @returns Whether the stored value shows.
 */
export function showsOwnRow(state: FormReading, row: number): boolean {
  const slot = state.slot[row];
  return (
    state.ownRows[slot] === true ||
    (state.work.rows.has(slot) &&
      readSelection(state, row)?.selections.length === 0)
  );
}
