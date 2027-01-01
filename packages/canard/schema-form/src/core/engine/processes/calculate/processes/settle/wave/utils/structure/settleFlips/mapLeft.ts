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
  const gone = new Set<number>();
  for (const id of flips)
    if (!state.live[id] && !gone.delete(id)) gone.add(id);
  const left = new Map<number, number>();
  for (const id of gone) left.set(state.slot[id], id);
  return left;
}
