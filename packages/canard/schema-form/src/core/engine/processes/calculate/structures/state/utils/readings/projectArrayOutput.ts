import {
  omitTrailingEmptyArray,
} from '@/schema-form/core/engine/foundations/utils/projection/omitTrailingEmptyArray';

/**
 * Apply a declared array-output option while preserving the untrimmed local value (MODEL 140).
 * @param value - The local value of the field holding the option.
 * @returns The array's projected value, or the local value for another kind.
 */
export function projectArrayOutput(value: unknown): unknown {
  return Array.isArray(value) ? omitTrailingEmptyArray(value) : value;
}
