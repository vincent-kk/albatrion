import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import { isFixedTerminal, isNeverDivided } from './isFixedTerminal';
import { asksForOneInputBelow } from './mixesFixedTerminals/asksForOneInputBelow';

/**
 * Tell whether a row of a tuple that moves could pass from an input that edits a value whole to fields that divide it, or back, so that
 * the value would have to be divided or gathered. Which positions a part of the row can meet is not asked: a tuple that asks for one input
 * somewhere at or below a row counts, unless every row is edited whole itself.
 * @param rows - The edges of each position, and those of the rows behind them.
 * @returns False where no declaration at or below the rows asks for one input.
 */
export const mixesFixedTerminals = (
  rows: readonly (readonly EdgeInput[])[],
): boolean =>
  !rows.every((row) => isFixedTerminal(row) || row.every(isNeverDivided)) &&
  asksForOneInputBelow(rows.flat());
