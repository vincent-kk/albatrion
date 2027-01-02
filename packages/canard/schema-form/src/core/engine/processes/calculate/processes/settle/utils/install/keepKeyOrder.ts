import type { State } from '../../../../structures/state/types/state';
import { isKept } from './isKept';
import { alignKeys } from './keepKeyOrder/alignKeys';

/**
 * Give a value to write the key order of the one that the field shows, where both have the same content. The order of keys is no part
 * of a value, so a write that only turns it changes nothing. A list is written all the same, because its rows are new ones even
 * when they are equal, and would show their keys in the new order.
 * @param state - The state before the write; read only.
 * @param id - The field.
 * @param value - The value to write.
 * @returns The value itself where it has other content, or its keys in the same order.
 */
export const keepKeyOrder = (
  state: State,
  id: number,
  value: unknown,
): unknown =>
  state.live[id] && isKept(state, id, value)
    ? alignKeys(value, state.solved[id])
    : value;
