import type { State } from '../../../../structures/state/types/state';

/**
 * Let a row the input added wait for the layout step, and let its conditions first read its own data.
 * @param state - The state after the row was created; gains the row in `layoutQueue` and `arrivals`.
 * @param row - The row.
 * @param occupant - The row that stood at its position; undefined past the previous length.
 */
export function enterRow(state: State, row: number, occupant?: number): void {
  state.work.layoutQueue.add(row);
  if (state.graph.hasConditions)
    state.work.arrivals.set(row, { occupant, isNew: true });
}
