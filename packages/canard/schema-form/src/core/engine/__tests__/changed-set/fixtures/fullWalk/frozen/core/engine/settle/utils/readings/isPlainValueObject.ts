// Frozen for judge W from src/core/engine/settle/utils/readings/isPlainValueObject.ts at 544b08ba1.
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';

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
