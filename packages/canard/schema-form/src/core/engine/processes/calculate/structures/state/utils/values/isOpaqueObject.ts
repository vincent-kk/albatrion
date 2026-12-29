import { isArray, isPlainObject } from '@winglet/common-utils/filter';

/**
 * Tell whether a value is an object without keys to read, such as a Date: a field holds it as one value.
 * @param value - Any value.
 * @returns True for an object that is neither a plain object nor an array.
 */
export function isOpaqueObject(value: unknown): boolean {
  return (
    value !== null &&
    typeof value === 'object' &&
    !isArray(value) &&
    !isPlainObject(value)
  );
}
