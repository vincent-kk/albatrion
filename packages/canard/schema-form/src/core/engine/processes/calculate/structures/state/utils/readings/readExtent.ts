import type { FormReading } from '../../types/formReading';

/**
 * Count the positions of an array: its member count (`State.members`; vacated prefix places are not positions of its
 * value), or for a bare array (no item template) its source's length.
 * @param state - The state; reads `members` or the stored source.
 * @param array - An array occurrence id.
 */
export function readExtent(state: FormReading, array: number): number {
  if (state.template[array].template[state.local[array]] !== null)
    return state.members[array];
  const storedValue = state.stored[state.slot[array]];
  return Array.isArray(storedValue) ? storedValue.length : 0;
}
