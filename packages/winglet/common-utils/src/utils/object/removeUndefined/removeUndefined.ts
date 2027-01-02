import { isArray } from '@/common-utils/utils/filter/isArray';
import { isPlainObject } from '@/common-utils/utils/filter/isPlainObject';

import { setDataProperty } from '../setDataProperty';

import type { RemoveUndefinedOptions } from './types/removeUndefinedOptions';

/**
 * Removes undefined record properties and applies the selected array policy.
 * @param input - Acyclic input to copy.
 * @param options - Array traversal and record prototype policies.
 * @returns The cleaned value. Array lengths and record keys may change.
 */
export function removeUndefined<Type>(input: Type, options?: RemoveUndefinedOptions): Type;
export function removeUndefined(input: unknown, options?: RemoveUndefinedOptions): unknown {
  if (isArray(input)) {
    if (options?.arrays === 'retain') return input;
    const preserve = options?.arrays === 'preserve';
    const result: unknown[] = preserve ? new Array(input.length) : [];
    for (let index = 0, length = input.length; index < length; index++) {
      if (preserve && !(index in input)) continue;
      const item = removeUndefined(input[index], options);
      if (preserve) result[index] = item;
      else if (item !== undefined) result[result.length] = item;
    }
    return result;
  }
  if (isPlainObject(input)) {
    const result: Record<string, unknown> =
      options?.objectPrototype !== 'ordinary' && Object.getPrototypeOf(input) === null
        ? Object.create(null)
        : {};
    for (const key of Object.keys(input)) {
      const value = removeUndefined(input[key], options);
      if (value !== undefined) setDataProperty(result, key, value);
    }
    return result;
  }
  return input;
}
