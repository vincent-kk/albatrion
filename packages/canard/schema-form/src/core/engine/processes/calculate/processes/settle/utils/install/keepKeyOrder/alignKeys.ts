import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

/**
 * Write the keys of a value, at every depth, in the order in which another one has them.
 * @param value - A value; read only.
 * @param held - One with the same content, or without some of the keys. These come last.
 * @returns A new object or list where an order differs, otherwise the value itself.
 */
export function alignKeys(value: unknown, held: unknown): unknown {
  if (value === held) return value;
  if (Array.isArray(value) && Array.isArray(held)) {
    const items = value.map((item, index) => alignKeys(item, held[index]));
    return items.every((item, index) => item === value[index]) ? value : items;
  }
  if (!isPlainObject(value) || !isPlainObject(held)) return value;
  const given = Object.keys(value);
  const names = [
    ...Object.keys(held).filter((key) => hasOwnProperty(value, key)),
    ...given.filter((key) => !hasOwnProperty(held, key)),
  ];
  const items = names.map((key) => alignKeys(value[key], held[key]));
  return names.every(
    (key, index) => key === given[index] && items[index] === value[key],
  )
    ? value
    : Object.fromEntries(names.map((key, index) => [key, items[index]]));
}
