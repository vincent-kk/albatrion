import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import { isFixedTerminal, isNeverDivided } from './isFixedTerminal';
import { asksForOneInput } from './isFixedTerminal/asksForOneInput';

/**
 * Tell whether a row of a tuple that moves could pass from an input that edits a value whole to fields that divide it, or back, so that
 * the value would have to be divided or gathered. Which positions a part of the row can meet is not asked: a tuple that asks for one input
 * somewhere below a row counts, unless every row is edited whole itself.
 * @param rows - The edges of each position, and those of the rows behind them.
 * @returns False where no declaration at or below the rows asks for one input.
 */
export function mixesFixedTerminals(
  rows: readonly (readonly EdgeInput[])[],
): boolean {
  if (rows.every((row) => isFixedTerminal(row) || row.every(isNeverDivided)))
    return false;
  const seen = new Set<EdgeInput['shape']>();
  return rows.some((row) => row.some((edge) => asksAtOrBelow(edge, seen)));
}

/** Look for a declaration that asks for one input at an edge or below it; a shape that returns on its own way is asked once. */
function asksAtOrBelow(edge: EdgeInput, seen: Set<EdgeInput['shape']>): boolean {
  if (asksForOneInput(edge)) return true;
  if (seen.has(edge.shape)) return false;
  seen.add(edge.shape);
  const { properties, prefix, items } = edge.layout();
  const asks = (below: EdgeInput) => asksAtOrBelow(below, seen);
  return (
    properties.some(asks) ||
    prefix.some((row) => row.some(asks)) ||
    items?.some(asks) === true
  );
}
