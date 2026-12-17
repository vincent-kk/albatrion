import { isPlainObject } from '@winglet/common-utils/filter';

/**
 * Tell whether a value is a recognized container (MODEL 63: "the recognized keys of arrays and plain objects"), whose
 * own keys are copied, compared and read; an array answers without its prototype being read.
 * @param value - Any value.
 * @returns A type guard narrowing to a string-keyed record: an array's keys are its index strings.
 */
export function isContainer(value: unknown): value is Readonly<Record<string, unknown>> {
  return Array.isArray(value) || isPlainObject(value);
}
