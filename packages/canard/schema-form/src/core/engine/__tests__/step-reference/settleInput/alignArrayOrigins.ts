import { append } from '../append';
import { readOriginAddress } from '../readOriginAddress';
import { readResetValue } from '../readResetValue';
import type { Field, Value } from '../types';

/**
 * Readdress surviving originals and their changed descendant arrays.
 * @param origins - Array alignment owned by the operation's checkpoint.
 * @param snapshot - Unchanged whole-form load.
 * @param array - Edited array occurrence.
 * @param positions - Previous index for each surviving position, or undefined for a new item.
 * @param inserted - Original value supplied by an explicit insertion.
 */
export function alignArrayOrigins(
  origins: Map<string, readonly Value[]>,
  snapshot: Value,
  array: Field,
  positions: readonly (number | undefined)[],
  inserted?: Value,
): void {
  const address = readOriginAddress(array);
  const previous =
    origins.get(address) ?? readResetValue(array, snapshot, origins);
  const destinations = new Map<string, string>();
  for (const [index, prior] of positions.entries())
    if (prior !== undefined)
      destinations.set(
        append(address, 'n' + prior),
        append(address, 'n' + index),
      );
  const moved: [string, readonly Value[]][] = [];
  for (const [key, entries] of origins) {
    if (!key.startsWith(address + '/n')) continue;
    origins.delete(key);
    const end = key.indexOf('/', address.length + 1);
    const prefix = end < 0 ? key : key.slice(0, end);
    const destination = destinations.get(prefix);
    if (destination)
      moved.push([destination + key.slice(prefix.length), entries]);
  }
  for (const [key, entries] of moved) origins.set(key, entries);
  origins.set(
    address,
    positions.map((prior) =>
      prior === undefined
        ? inserted
        : Array.isArray(previous)
          ? previous[prior]
          : undefined,
    ),
  );
}
