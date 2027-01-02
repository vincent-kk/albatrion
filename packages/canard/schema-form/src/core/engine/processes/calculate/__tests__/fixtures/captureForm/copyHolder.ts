import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { identify } from './identify';

/**
 * Copy a collection of small records, such as the last reading of each field: the collection, and what each record holds
 * itself. The values in a record are referred to by identity; the engine never changes one in place.
 * @param value - A member of the engine state.
 * @returns The copy, which no later write changes, for a deep comparison with another copy.
 */
export function copyHolder(value: unknown): unknown {
  if (value instanceof Map)
    return [...value].map(([key, record]) => [key, copyMembers(record)]);
  return copyMembers(value);
}
/** Copy what a record holds itself. */
function copyMembers(record: unknown): unknown {
  if (record instanceof Set) return { set: [...record].map(identify) };
  if (isArray(record)) return Array.from(record, identify);
  if (!isPlainObject(record)) return identify(record);
  return Object.entries(record).map(([name, value]) => [name, identify(value)]);
}
