import type { State } from '../../../../../structures/state/types/state';

/**
 * Identify a declared key that takes an omitted value because at least one occurrence is live (MODEL 280).
 * @param state - The mounted state; read only.
 * @param instanceMap - The object's instance map.
 * @param list - The local ids of the key's occurrences.
 * @returns True when at least one occurrence of the key is live.
 */
export function hasLiveChild(
  state: State,
  instanceMap: readonly number[],
  list: readonly number[],
): boolean {
  for (let listIndex = 0; listIndex < list.length; listIndex++)
    if (state.live[instanceMap[list[listIndex]]]) return true;
  return false;
}
