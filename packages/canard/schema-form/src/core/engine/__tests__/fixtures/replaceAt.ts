import { isArray } from '@winglet/common-utils/filter';

/**
 * Copy a value with another one at an address.
 * @param value - The value; what is missing on the way becomes an object.
 * @param path - The address below it.
 * @param next - The value for the address; undefined leaves an object without the key.
 * @returns The copy.
 */
export function replaceAt(
  value: any,
  [key, ...rest]: readonly string[],
  next: unknown,
): any {
  if (key === undefined) return next;
  const placed = replaceAt(value?.[key], rest, next);
  if (isArray(value))
    return value.map((item, index) => (String(index) === key ? placed : item));
  const { [key]: _, ...others } = value ?? {};
  return placed === undefined ? others : { ...others, [key]: placed };
}
