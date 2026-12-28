import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty, setDataProperty } from '@winglet/common-utils/object';

import { isCanonicalArrayIndex } from '@/schema-form/core/engine/foundations/utils/paths/isCanonicalArrayIndex';

/** A value with a write placed inside it. */
interface Placement {
  readonly value: unknown;
  /** Whether every list on the way has the position the write names; the write is void otherwise. */
  readonly hasPosition: boolean;
}

/**
 * Place a write inside a value that no field divides. A name is a key of an object and a position of a list. Where
 * neither stands, a decimal name asks for a list, which has no position yet, and any other name for an object.
 * @param held - The value that stands there; never changed.
 * @param names - The rest of the address, empty for the value itself.
 * @param value - The value to place, undefined to take the key away or empty the position.
 * @returns A copy along the way, sharing everything beside it.
 */
export function placeWithin(
  held: unknown,
  names: readonly string[],
  value: unknown,
): Placement {
  if (names.length === 0) return { value, hasPosition: true };
  const [name, ...rest] = names;
  if (!isPlainObject(held) && isCanonicalArrayIndex(name)) {
    const list: readonly unknown[] = Array.isArray(held) ? held : [];
    const position = Number(name);
    if (position >= list.length) return { value: list, hasPosition: false };
    const below = placeWithin(list[position], rest, value);
    const rows = list.slice();
    rows[position] = below.value;
    return { ...below, value: rows };
  }
  const record: Record<string, unknown> = isPlainObject(held)
    ? { ...held }
    : {};
  const below = placeWithin(getOwnProperty(record, name), rest, value);
  if (below.value === undefined) delete record[name];
  else setDataProperty(record, name, below.value);
  return { ...below, value: record };
}
