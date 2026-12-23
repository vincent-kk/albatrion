import type { FormReading } from '../../../types/formReading';
import { resolveLiveItem } from '../../selections/resolveLiveItem';
import { isDeepSame } from '../../values/isDeepSame';

/**
 * Compare an array position by position; one without an item template holds its source as it is.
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
  const source = Array.isArray(stored) ? stored : undefined;
  if (state.template[id].template[state.local[id]] === null)
    return isDeepSame(value, source);
  const count = state.members[id];
  if (!Array.isArray(value)) return value === undefined && !source && !count;
  if ((!source && !count) || value.length !== count) return false;
  // By index: a hole in a written list is a vacant position, not one to skip.
  for (let index = 0; index < count; index++)
    if (
      !isOwn(
        state,
        resolveLiveItem(state, state.items[id]![index]),
        value[index],
      )
    )
      return false;
  return true;
}
