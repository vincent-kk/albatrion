import type { FormReading } from '../../types/formReading';
import { readSelection } from './readSelection';

/**
 * Resolve a selected address to the occurrence reading it now.
 * @param state - The mounted state.
 * @param id - A representative field at the address.
 * @returns The currently live twin, or -1 while the address is inactive.
 */
export function findLiveTwin(state: FormReading, id: number): number {
  if (state.live[id]) return id;
  const choice = readSelection(state, id);
  const twin = choice && choice.field >= 0 ? state.instanceMap[id][choice.field] : -1;
  return state.live[twin] ? twin : -1;
}
