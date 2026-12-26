import type { ReadDecision } from '../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../structures/state/types/state';
import { readFormerLayout } from './readFormerLayout';

/**
 * Read the conditions of a row as the row that stood at its position had decided them, because the row shows through the
 * layout of that one.
 * @param state - The state; read only.
 * @param row - The row.
 * @param occupant - The row that stood there, an instance of the same template.
 * @param decide - Reads the conditions around the row.
 * @returns The reader for the row and for everything in it.
 */
export function readFormerDecision(
  state: State,
  row: number,
  occupant: number,
  decide: ReadDecision,
): ReadDecision {
  const instance = state.instanceMap[row];
  return (gate) =>
    state.instanceMap[gate] === instance
      ? readFormerLayout(state, state.instanceMap[occupant][state.local[gate]])
      : decide(gate);
}
