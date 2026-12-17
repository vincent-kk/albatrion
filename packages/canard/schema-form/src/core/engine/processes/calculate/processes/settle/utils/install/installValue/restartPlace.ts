import type { State } from '../../../../../structures/state/types/state';
import { createItem } from '../../instances/createItem';
import { retireItem } from '../../instances/retireItem';
import { relive } from '../../presence/relive';

/**
 * Restarts a prefix place that a whole write vacates, a member the write truncates (MODEL 86, 397): its item retires and a
 * fresh item without original takes the place, which keeps its position's original until the operation ends
 * (`dropVacatedOriginals`).
 * @param state - The mounted state; retires and creates items and appends to `vacated`.
 * @param array - The array occurrence id.
 * @param list - The array's item list; its entry at `i` is replaced.
 * @param index - The vacated place, at or beyond the member count and below the prefix length.
 */
export function restartPlace(
  state: State,
  array: number,
  list: number[],
  index: number,
) {
  const original = state.original[list[index]];
  retireItem(state, list[index]);
  list[index] = createItem(state, array, undefined, undefined, index);
  state.original[list[index]] = original;
  state.vacated.push(list[index]);
  state.pos[list[index]] = index;
  relive(state, list[index]);
}
