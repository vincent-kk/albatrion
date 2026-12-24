import { LEAF } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';

/**
 * Tell whether a source is one stored payload with no fields below it: a leaf, or a row whose value belongs to its array
 * (`OccurrenceTable.ownRows`). Every reader that assembles a source from the children stops here.
 * @param state - The state; reads the kind of the occurrence and the mark of its slot.
 * @param id - An occurrence id.
 * @returns True for a leaf and an own row.
 */
export function isStoredWhole(
  state: Pick<FormReading, 'kind' | 'slot' | 'ownRows'>,
  id: number,
): boolean {
  return state.kind[id] === LEAF || state.ownRows[state.slot[id]] === true;
}
