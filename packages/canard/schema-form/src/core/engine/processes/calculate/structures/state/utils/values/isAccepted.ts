import { K_ARRAY, K_BOOLEAN, K_NULL, K_NUMBER, K_OBJECT, K_STRING } from '../../../contract/utils/kinds/kindBits';

/**
 * Tell whether a source belongs to the accepted kinds (MODEL lines 130-136); a number must be finite.
 * @param mask - The field's accepted kinds, a bit set of the `K_*` constants.
 * @param value - The stored source to test.
 * @returns True when the source's kind is in the mask; `undefined` and other kinds are never accepted.
 */
export function isAccepted(mask: number, value: unknown): boolean {
  switch (typeof value) {
    case 'string':
      return (mask & K_STRING) !== 0;
    case 'boolean':
      return (mask & K_BOOLEAN) !== 0;
    case 'number':
      return (mask & K_NUMBER) !== 0 && Number.isFinite(value);
    case 'object':
      return value === null
        ? (mask & K_NULL) !== 0
        : Array.isArray(value)
          ? (mask & K_ARRAY) !== 0
          : (mask & K_OBJECT) !== 0;
    default:
      return false;
  }
}
