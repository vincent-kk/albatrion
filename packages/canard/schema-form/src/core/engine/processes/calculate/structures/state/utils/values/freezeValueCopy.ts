import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

/**
 * Freeze the data containers of a retained publication on an independent copy.
 * @param value - Kept value assembled from acyclic stored data.
 * @returns A deeply frozen copy of arrays and records, with opaque values passed through.
 */
export function freezeValueCopy(value: unknown): unknown {
  if (isArray(value)) return Object.freeze(value.map(freezeValueCopy));
  if (!isPlainObject(value)) return value;
  const copy: Record<string, unknown> = {};
  for (const key of Object.keys(value)) setDataProperty(copy, key, freezeValueCopy(value[key]));
  return Object.freeze(copy);
}
