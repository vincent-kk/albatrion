import { isArray } from '@winglet/common-utils/filter';

import type { FormReading } from '../../../types/formReading';
import { resolveLiveItem } from '../../selections/resolveLiveItem';

/**
 * Compare an array position by position.
 * @param state - The state.
 * @param id - A live array.
 * @param value - The value to compare.
 * @param isOwn - Compares one item with a value.
 * @returns Whether the value equals what the array holds.
 */
export function isOwnList(
  state: FormReading,
  id: number,
  value: unknown,
  isOwn: (state: FormReading, id: number, value: unknown) => boolean,
): boolean {
  const stored = state.stored[state.slot[id]];
  const source = isArray(stored) ? stored : undefined;
  const count = state.members[id];
  if (!isArray(value)) return value === undefined && !source && !count;
  if ((!source && !count) || value.length !== count) return false;
  // By index: a hole in a written list is a vacant position, not one to skip.
  for (let index = 0; index < count; index++) {
    const item = resolveLiveItem(state, state.items[id]![index]);
    // A source that no type reads shows nothing, and a list with a hole there ends it.
    if (
      value[index] === undefined &&
      state.stored[state.slot[item]] !== undefined
    )
      return false;
    if (!isOwn(state, item, value[index])) return false;
  }
  return true;
}
