import type { State } from '../../../../../../../structures/state/types/state';

/**
 * Read the value of a journaled cell at the start of the operation.
 * @param state - The state with the current operation journal.
 * @param column - The journaled column to read.
 * @param id - The occurrence whose cell to read.
 * @returns The value before the first write, or the current value if the cell was untouched.
 */
export function readPriorCell(state: State, column: readonly unknown[], id: number): unknown {
  for (let index = 0; index < state.journalAt.length; index++)
    if (state.journalColumn[index] === column && state.journalAt[index] === id)
      return state.journalBefore[index];
  return column[id];
}
