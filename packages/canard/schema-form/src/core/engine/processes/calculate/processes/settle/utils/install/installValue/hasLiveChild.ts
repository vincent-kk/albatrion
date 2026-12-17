import type { Form } from '../../../../../structures/state/types/form';

/**
 * Identify a declared key that takes an omitted value because at least one occurrence is live (MODEL 280).
 * @param form - The mounted form; read only.
 * @param instanceMap - The object's instance map.
 * @param list - The local ids of the key's occurrences.
 * @returns True when at least one occurrence of the key is live.
 */
export function hasLiveChild(
  form: Form,
  instanceMap: readonly number[],
  list: readonly number[],
): boolean {
  for (let listIndex = 0; listIndex < list.length; listIndex++)
    if (form.live[instanceMap[list[listIndex]]]) return true;
  return false;
}
