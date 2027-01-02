import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import { isFixedTerminal } from './isFixedTerminal';
import { takesContainer } from './isFixedTerminal/takesContainer';

/**
 * Tell whether a tuple edits some of its rows whole and divides others into fields, so that a row that moves from one to the other would
 * have to be divided or gathered.
 * @param rows - The edges of each position, and those of the rows behind them.
 * @returns False where the other rows take no container.
 */
export const mixesFixedTerminals = (
  rows: readonly (readonly EdgeInput[])[],
): boolean =>
  rows.some(isFixedTerminal) &&
  rows.some((row) => !isFixedTerminal(row) && row.some(takesContainer));
