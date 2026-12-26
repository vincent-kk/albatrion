import type { FormReading } from '../../types/formReading';
import type { GateCoordinate } from '../../../graph/types/selection';

/**
 * Test whether an attached decision passes its required polarity.
 * @param state - The state with current gate decisions.
 * @param instance - Local and external occurrences of the reading unit.
 * @param coordinate - The required decision and polarity.
 * @returns True for a known decision of the required polarity.
 */
export function matchesGate(state: Pick<FormReading, 'solved'>, instance: readonly number[], coordinate: GateCoordinate): boolean {
  return state.solved[instance[coordinate.occurrence]] === !coordinate.negated;
}
