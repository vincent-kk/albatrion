import type { State } from '../../../../../../structures/state/types/state';

/**
 * Map the address slots whose field a layout step took away to that field. A field that the step first showed and then took away again
 * turned twice, and nothing goes on from it, because nobody has seen it.
 * @param state - The state after every reached field followed its conditions; read only.
 * @param flips - The fields whose liveness changed in the step, once for each change.
 * @returns The fields that were live before the step and are not now, by slot.
 */
export function mapLeft(
  state: State,
  flips: readonly number[],
): Map<number, number> {
  const left = new Map<number, number>();
  const turned: number[] = [];
  for (const id of flips) {
    if (state.live[id]) continue;
    // The places of an address of several types share its slot, so they are counted one by one below.
    if (state.selectionAt[id]) turned.push(id);
    else if (!left.delete(state.slot[id])) left.set(state.slot[id], id);
  }
  for (const id of listOdd(turned)) left.set(state.slot[id], id);
  return left;
}

/** List the fields that occur an odd number of times. */
function listOdd(ids: readonly number[]): Iterable<number> {
  const odd = new Set<number>();
  for (const id of ids) if (!odd.delete(id)) odd.add(id);
  return odd;
}
