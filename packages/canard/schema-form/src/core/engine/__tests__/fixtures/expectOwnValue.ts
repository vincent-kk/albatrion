import { expect } from 'vitest';

import { isEmptyObject, isPlainObject } from '@winglet/common-utils/filter';

/**
 * Compare a field's value with the own value the wave reference reads. An object or an array without a value still
 * shows its input component an empty container, which the reference reads as absent.
 * @param actual - The engine's value.
 * @param own - The reference's own value.
 * @param label - Names the field in a failure.
 */
export function expectOwnValue(
  actual: unknown,
  own: unknown,
  label: string,
): void {
  const isEmpty = Array.isArray(actual)
    ? actual.length === 0
    : isPlainObject(actual) && isEmptyObject(actual);
  if (own !== undefined || !isEmpty) expect(actual, label).toStrictEqual(own);
}
