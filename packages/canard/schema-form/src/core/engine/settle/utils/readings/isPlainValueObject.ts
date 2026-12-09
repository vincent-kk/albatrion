import type { ModelValue } from '../../types/modelData';

/**
 * Decide whether the calculation model can decompose an object into data keys.
 * @param value - A value entering a copy, reading, or comparison.
 * @returns Whether it has the ordinary object prototype or no prototype.
 */
export function isPlainValueObject(
  value: unknown,
): value is Readonly<Record<string, ModelValue>> {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
