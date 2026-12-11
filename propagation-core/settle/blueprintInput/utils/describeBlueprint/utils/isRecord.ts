/**
 * Tell a plain record apart from other values.
 * @param value - Any value
 * @returns Whether the value is a non-null object that is not an array
 */
export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
