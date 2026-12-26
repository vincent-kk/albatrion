import { isRecord } from './isRecord';
import type { Value } from './types';

/**
 * Present structural JSON objects to rules in a stable key order.
 * @param value - An input or one assembled view.
 * @returns An equivalent value whose objects use canonical own-key order.
 */
export function canonicalValue(value: Value): Value {
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, canonicalValue(value[key])]),
  );
}
