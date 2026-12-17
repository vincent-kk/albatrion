/**
 * JSON replacer for pinned readings: encode the values JSON drops or merges so that a digest distinguishes them.
 * @param _key - Property name, unused
 * @param value - Value to encode
 * @returns A JSON-safe stand-in that keeps the distinction
 */
export function encodePinnedValue(_key: string, value: unknown): unknown {
  if (value === undefined) return '[undefined]';
  if (typeof value === 'number' && !Number.isFinite(value)) return `[${value}]`;
  if (Object.is(value, -0)) return '[-0]';
  if (typeof value === 'function' || typeof value === 'symbol')
    return `[${typeof value}]`;
  if (value instanceof Error)
    return {
      error: value.name,
      message: value.message,
      code: Reflect.get(value, 'code'),
    };
  if (value instanceof Map) return { map: [...value] };
  if (value instanceof Set) return { set: [...value] };
  return value;
}
