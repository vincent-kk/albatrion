import { replaceAt } from './replaceAt';

/**
 * Spell the load that gives an address what a reset of it gives: the form keeps its values and the address gets its
 * original data back. The wave reference has no reset of a subtree, so it judges the address by this load. Other fields
 * can differ, since a load also fills their defaults.
 * @param before - The form's output before the reset.
 * @param original - Data that holds the original of the address.
 * @param path - The address.
 * @returns The load.
 */
export function loadAfterReset(
  before: unknown,
  original: unknown,
  path: readonly string[],
) {
  const portion = readAt(original, path);
  return { kind: 'load', value: replaceAt(before, path, portion) } as const;
}

/**
 * Read a value at an address.
 * @param value - The value.
 * @param path - The address below it.
 * @returns What it holds there, or undefined.
 */
export const readAt = (value: unknown, path: readonly string[]): unknown =>
  path.reduce<any>((record, key) => record?.[key], value);
