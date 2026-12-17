import type { State } from '../../types/state';
import type { GateCoordinate } from '../../../graph/types/selection';

/**
 * Test whether an attached decision passes its required polarity.
 * @param state - The state with current gate decisions.
 * @param instance - Local and external occurrences of the reading unit.
 * @param coordinate - The required decision and polarity.
 * @param readGate - The decision reader for an empty member at departure.
 * @returns True for a known decision of the required polarity.
 */
export function matchesGate(state: Pick<State, 'solved'>, instance: readonly number[], coordinate: GateCoordinate, readGate?: (id: number) => unknown): boolean {
  const id = instance[coordinate.occurrence];
  return (readGate ? readGate(id) : state.solved[id]) === !coordinate.negated;
}
