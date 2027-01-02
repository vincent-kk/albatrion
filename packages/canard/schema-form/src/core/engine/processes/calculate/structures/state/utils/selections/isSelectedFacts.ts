import type { SelectedFacts } from '../../../graph/types/selection';

/**
 * Tell the facts of a selection from anything else a solved value or an entry of a layout can hold. A selector has
 * either undecided state or a solved fact record.
 * @param value - The value kept for an occurrence.
 * @returns Whether it is a fact record.
 */
export function isSelectedFacts(value: unknown): value is SelectedFacts {
  return value !== null && typeof value === 'object' && 'selections' in value;
}
