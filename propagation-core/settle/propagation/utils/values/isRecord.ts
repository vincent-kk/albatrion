import { isPlainValueObject } from '@/schema-form/core/engine/settle/utils/readings/isPlainValueObject';

/**
 * Tell whether a value is a plain object (prototype `Object.prototype` or none): the only source an object field reads
 * keys from (MODEL 63: only arrays and plain objects are recognized containers). Any other object, such as a Date, is
 * an opaque value an object field accepts and reads as itself (MODEL 140; `isMisfit` judges acceptance).
 * @param value - Any value.
 * @returns A type guard narrowing to a string-keyed record.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return isPlainValueObject(value);
}
