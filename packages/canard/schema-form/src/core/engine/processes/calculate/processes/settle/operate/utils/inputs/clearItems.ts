import type { State } from '../../../../../structures/state/types/state';
import { readExtent } from '../../../../../structures/state/utils/readings/readExtent';
import { write } from './write';

/**
 * Clear a branch array: with items, one operation installs the empty list as the array's own source and every item leaves
 * with what it owns, its original included. At zero extent nothing happens.
 * @param state - The mounted state.
 * @param id - A live array occurrence.
 */
export function clearItems(state: State, id: number) {
  if (readExtent(state, id) === 0) return;
  write(state, id, []);
}
