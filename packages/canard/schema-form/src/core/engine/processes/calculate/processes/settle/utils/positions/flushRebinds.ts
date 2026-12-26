import type { State } from '../../../../structures/state/types/state';
import { rebindCell } from './rebindCell';

/**
 * Rebind each position cell whose arrays changed, from its lowest changed level, and clear its mark. `publishWave` calls it
 * first: after every change of an item list and before an output is published, so no cell reads a former item.
 * @param state - The state; empties `rebinds` and resets each listed cell's `rebindLevel` to Infinity.
 */
export function flushRebinds(state: State): void {
  const list = state.rebinds;
  for (let listIndex = 0; listIndex < list.length; listIndex++) {
    const cell = list[listIndex];
    rebindCell(state, cell, state.rebindLevel[cell]);
    state.rebindLevel[cell] = Infinity;
  }
  list.length = 0;
}
