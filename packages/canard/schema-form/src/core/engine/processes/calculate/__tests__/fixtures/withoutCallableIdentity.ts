import { isArray } from '@winglet/common-utils/filter';

/**
 * Compare the content of callback arguments while permitting private schema delegates.
 * @param value - An isolated or original metadata component.
 * @returns The same plain content with callable identities replaced by markers.
 */
export function withoutCallableIdentity(value: unknown): unknown {
  if (typeof value === 'function') return { callable: true };
  if (isArray(value)) return value.map(withoutCallableIdentity);
  if (value !== null && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, data]) => [
        key,
        withoutCallableIdentity(data),
      ]),
    );
  return value;
}
