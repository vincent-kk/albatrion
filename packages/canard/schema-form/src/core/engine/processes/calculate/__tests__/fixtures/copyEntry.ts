import { isArray } from '@winglet/common-utils/filter';

import { identify } from './captureForm/identify';
import { isDefinition } from './keepDefinitions';

/**
 * Copy containers and collections. A set and a map are copied in their order, with the keys of a map by identity, because
 * the engine walks the one and looks the other up. The compiled form is referred to by identity, and so is an object of
 * a class, whose content no copy can hold.
 * @param value - Any value a form holds.
 * @returns The copy, which no later write changes, for a deep comparison with another copy.
 */
export function copyEntry(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value;
  if (isDefinition(value)) return identify(value);
  if (isArray(value)) return Array.from(value, copyEntry);
  if (value instanceof Set) return { set: [...value].map(identify) };
  if (value instanceof Map)
    return {
      map: [...value].map(([key, entry]) => [identify(key), copyEntry(entry)]),
    };
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null)
    return identify(value);
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, copyEntry(entry)]),
  );
}
