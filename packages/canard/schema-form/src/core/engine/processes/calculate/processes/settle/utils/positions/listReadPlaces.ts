import type { State } from '../../../../structures/state/types/state';
import { readsOutputAt } from './readsOutputAt';

/**
 * List the places a position cell is registered at as a reader.
 * @param state - The state; reads the way the cell is bound to.
 * @param cell - A position cell.
 * @returns The places; none before its first rebind, which registers it.
 */
export function listReadPlaces(state: State, cell: number): readonly number[] {
  const way = state.chain[cell] ?? [];
  const address = state.template[cell].position[state.local[cell]]!;
  return way.filter((_, step) => readsOutputAt(step, way.length, address));
}
