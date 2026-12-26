import type { FormReading } from '../../types/formReading';
import type { ReadDecision } from '../../types/readDecision';
import { readSelection } from './readSelection';

/**
 * Resolve a selected address to the occurrence reading it now.
 * @param state - The mounted state.
 * @param id - A representative field at the address.
 * @param read - Reads the selection of the address when it is not the one in effect.
 * @returns The currently live twin, or -1 while the address is inactive.
 */
export function findLiveTwin(
  state: FormReading,
  id: number,
  read?: ReadDecision,
): number {
  if (state.live[id]) return id;
  const choice = readSelection(state, id, read);
  const twin =
    choice && choice.field >= 0 ? state.instanceMap[id][choice.field] : -1;
  return state.live[twin] ? twin : -1;
}
