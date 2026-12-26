import type { FormReading } from '../../../types/formReading';
import { readPublishedCopy } from '../readPublishedCopy';

/**
 * Place the value an array holds at a position without a field (`placeChild`): what is stored there, as it was written.
 * @param state - The form.
 * @param child - The row.
 * @returns The published copy.
 */
export function placeOwnRow(state: FormReading, child: number): unknown {
  return readPublishedCopy(state, state.stored[state.slot[child]]);
}
