import type { FormReading } from '../../types/formReading';
import { findLiveTwin } from './findLiveTwin';

/**
 * Return the live field of a position or address, retaining its representative while inactive.
 * @param state - The mounted state.
 * @param id - An occurrence sharing the address.
 * @returns The live twin or the address's representative.
 */
export function resolveLiveItem(state: FormReading, id: number): number {
  if (!state.selectionAt[id]) return id;
  const live = findLiveTwin(state, id);
  return live < 0 ? state.slot[id] : live;
}
