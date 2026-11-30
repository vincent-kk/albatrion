import { isRecord } from './isRecord';
import type { Template, Value } from './types';

/**
 * Apply a partial object to the existing value. An array or scalar replaces its entire key.
 * @param previous - Value before the caller merge.
 * @param patch - Explicit keys from the caller.
 * @param template - Declaration marking whole terminal values within the patch.
 * @returns Merged value without altering either input.
 */
export function mergeValue(
  previous: Value,
  patch: Value,
  template?: Template,
): Value {
  if (template?.isTerminal || !isRecord(patch)) return patch;
  const original = isRecord(previous) ? previous : {};
  const result = {
    ...original,
    ...Object.fromEntries(
      Object.entries(patch).map(([key, value]) => [
        key,
        mergeValue(
          Object.prototype.hasOwnProperty.call(original, key)
            ? original[key]
            : undefined,
          value,
          template?.properties.get(key),
        ),
      ]),
    ),
  };
  for (const key of Object.keys(patch))
    if (result[key] === undefined) delete result[key];
  return result;
}
