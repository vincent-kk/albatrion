/**
 * Tell whether a value is a non-null, non-array object: the only source an object field reads keys from.
 * @param value - Any value.
 * @returns A type guard narrowing to a string-keyed record.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
