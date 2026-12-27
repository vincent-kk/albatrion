import type { State } from '../../../../../../structures/state/types/state';
import { measureReach } from '../measureReach';

/**
 * Read how far the snapshot reaches below a container. A child past it appears with the next step. A list that showed as a
 * field reaches every row it has now, a list that showed as a value the rows it had, any other value none. An object
 * needs no value, so only a value that is no object holds its fields back: a named field has the position -1.
 * @param state - The state in a layout step; keeps the answer for the other children.
 * @param id - The container, or a negative id above the root.
 * @returns The first position out of reach.
 */
export function readReach(state: State, id: number): number {
  if (id < 0) return Infinity;
  const { reaches } = state.work;
  const known = reaches.get(id);
  if (known !== undefined) return known;
  const reach = measureReach(state.snapshot, id);
  reaches.set(id, reach);
  return reach;
}
