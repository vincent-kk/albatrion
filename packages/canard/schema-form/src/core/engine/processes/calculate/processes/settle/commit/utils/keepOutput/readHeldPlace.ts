import type { State } from '../../../../../structures/state/types/state';
import { readPlace } from './readPlace';

/**
 * Read what the published output around a container holds at its place before the container has one of its own: an
 * undeclared key that becomes a field, or a row in the place of another. Where the containers around it are new as well,
 * the place is followed down from the innermost published one, as far as a value stands.
 * @param state - The state at commit, before it publishes; read only.
 * @param id - A field occurrence.
 * @returns The value at the place, or undefined where nothing stands.
 */
export function readHeldPlace(state: State, id: number): unknown {
  const { parent, published } = state;
  const passed: number[] = [];
  let at = id;
  while (parent[at] >= 0 && published[parent[at]] === undefined) {
    passed.push(at);
    at = parent[at];
  }
  let held = parent[at] < 0 ? undefined : readPlace(state, at, published[parent[at]]);
  for (let index = passed.length - 1; index >= 0 && held !== undefined; index--)
    held = readPlace(state, passed[index], held);
  return held;
}
