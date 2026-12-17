import { isArray, isPlainObject } from '@winglet/common-utils/filter';

/**
 * Copy plain records and arrays recursively, keeping functions and every other leaf by reference.
 * The step reference receives such copies so that nothing it does to a schema or an input reaches the engine.
 * @param value - Authored schema, caller input or context
 * @returns An independent copy with the same leaves
 */
export function copyPlainData(value: unknown): unknown {
  if (isArray(value)) return value.map(copyPlainData);
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, copyPlainData(item)]),
  );
}
