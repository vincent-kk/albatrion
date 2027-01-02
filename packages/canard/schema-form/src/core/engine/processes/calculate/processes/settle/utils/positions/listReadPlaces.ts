import type { State } from '../../../../structures/state/types/state';
import { readsOutputAt } from './readsOutputAt';

/**
 * List the places at which a position cell reads the output.
 * @param state - The state.
 * @param cell - A position cell.
 * @param way - The way it takes; the one it is bound to when left out, where it is registered as a reader.
 * @returns The places; none before its first rebind, which registers it.
 */
export function listReadPlaces(
  state: State,
  cell: number,
  way: readonly number[] = state.chain[cell] ?? [],
): readonly number[] {
  const address = state.template[cell].position[state.local[cell]]!;
  return way.filter((_, step) => readsOutputAt(step, way.length, address));
}
