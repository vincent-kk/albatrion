import type { State } from '../../../../../structures/state/types/state';
import { readPlace } from './readPlace';

/**
 * Read what the published output around a container holds at its place before the container has one of its own: an
 * undeclared key that becomes a field, or a row in the place of another. A container around it that is new as well is asked
 * in turn.
 * @param state - The state at commit, before it publishes; read only.
 * @param id - A field occurrence.
 * @returns The value at the place, or undefined where nothing stands.
 */
export function readHeldPlace(state: State, id: number): unknown {
  const parent = state.parent[id];
  if (parent < 0) return undefined;
  const around = state.published[parent] ?? readHeldPlace(state, parent);
  return readPlace(state, id, around);
}
