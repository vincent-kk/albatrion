import type { State } from '../../../../structures/state/types/state';
import { rebindCell } from './rebindCell';

/**
 * Rule P1a, R4, the flush: after every membership assignment of an input phase and before the outputs are published, rebind
 * each cell of the dirty list from its lowest changed level and clear its mark. Called at the entry of `publishWave`;
 * an empty list costs one length read.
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
