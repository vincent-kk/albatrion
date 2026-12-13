import { dropUndefined } from '../../../../utils/values/dropUndefined';
import { isRecord } from '../../../../utils/values/isRecord';
import { readOwnKey } from '../../../../utils/values/readOwnKey';
import { setOwnKey } from '../../../../utils/values/setOwnKey';

/**
 * Apply an object patch to plain data (MODEL 278). Named undefined removes a key and a non-record base supplies
 * no keys.
 * @param before - The preceding retained or working portion.
 * @param patch - A copied record with its explicit clear keys.
 * @returns The merged record, leaving the inputs intact.
 */
export function overlayRecord(before: unknown, patch: Record<string, unknown>): Record<string, unknown> {
  if (!isRecord(before)) return dropUndefined(patch);
  const result = { ...before };
  for (const key of Object.keys(patch)) {
    const value = patch[key];
    if (value === undefined) delete result[key];
    else setOwnKey(result, key, isRecord(value) ? overlayRecord(readOwnKey(before, key), value) : value);
  }
  return result;
}
