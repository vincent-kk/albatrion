import type { Form } from '../../../../../../../structures/state/types/form';

/**
 * Read the value of a journaled cell at the start of the operation.
 * @param form - The form with the current operation journal.
 * @param column - The journaled column to read.
 * @param id - The occurrence whose cell to read.
 * @returns The value before the first write, or the current value if the cell was untouched.
 */
export function readPriorCell(form: Form, column: readonly unknown[], id: number): unknown {
  for (let index = 0; index < form.journalAt.length; index++)
    if (form.journalColumn[index] === column && form.journalAt[index] === id)
      return form.journalBefore[index];
  return column[id];
}
