/**
 * Address one owned cell in its content order without confusing a hole with undefined.
 * @param value - Published object or array matched to this content layout
 * @param ordinal - Consecutive content coordinate
 * @param keys - Stable object key order, absent for an array
 * @returns Own property key, or absence at an array hole.
 */
export function readCompoundKey(
  value: object, ordinal: number, keys: readonly PropertyKey[] | undefined,
): PropertyKey | undefined {
  if (keys) return keys[ordinal];
  return Object.prototype.hasOwnProperty.call(value, ordinal) ? ordinal : undefined;
}
