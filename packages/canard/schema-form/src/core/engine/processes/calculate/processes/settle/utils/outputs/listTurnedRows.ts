/**
 * List the rows that the end of a list shows or hides, because the list leaves out another number of empty rows than before.
 * @param rows - The rows of the list now.
 * @param before - How many of them it showed; infinite where it showed every row.
 * @param after - How many it shows.
 */
export const listTurnedRows = (
  rows: readonly number[],
  before: number,
  after: number,
): readonly number[] =>
  rows.slice(Math.min(before, after), Math.max(before, after));
