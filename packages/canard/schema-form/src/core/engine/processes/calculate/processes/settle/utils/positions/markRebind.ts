import type { State } from '../../../../structures/state/types/state';

/**
 * Record that the item a position cell passes at a level is another one, keeping the lowest such level. The cell is listed
 * the first time, and `flushRebinds` rebinds it.
 * @param state - The state; lowers `rebindLevel` of the cell and may append it to `rebinds`.
 * @param cell - A position cell occurrence.
 * @param level - The level whose array position changed occupant, from 1; 0 for a cell just created (nothing bound).
 */
export function markRebind(state: State, cell: number, level: number): void {
  const was = state.rebindLevel[cell];
  if (level >= was) return;
  if (was === Infinity) state.rebinds.push(cell);
  state.rebindLevel[cell] = level;
}
