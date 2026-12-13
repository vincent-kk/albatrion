import type { Form } from '../../../types/form';

/**
 * Identify a declared key that takes an omitted value because at least one occurrence is live (MODEL 280).
 * @param form - The mounted form; read only.
 * @param m - The object's instance map.
 * @param list - The local ids of the key's occurrences.
 * @returns True when at least one occurrence of the key is live.
 */
export function hasLiveChild(
  form: Form,
  m: readonly number[],
  list: readonly number[],
): boolean {
  for (let i = 0; i < list.length; i++)
    if (form.live[m[list[i]]]) return true;
  return false;
}
