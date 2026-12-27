import type { State } from '../../../../structures/state/types/state';
import { rebindCell } from './rebindCell';

/**
 * Rebind each position cell whose lists changed. `publishWave` calls it first: after every change of an item list and
 * before an output is published, so no cell reads a former item.
 * @param state - The state; empties `rebinds`.
 */
export function flushRebinds(state: State): void {
  for (const cell of state.rebinds) rebindCell(state, cell);
  state.rebinds.clear();
}
