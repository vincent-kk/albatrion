import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty, removeUndefined, setDataProperty } from '@winglet/common-utils/object';

import { MERGE_REMOVE_UNDEFINED_OPTIONS } from '../../../../constants/mergeRemoveUndefinedOptions';

/**
 * Apply an object patch to plain data (MODEL 278). Named undefined removes a key and a non-record base supplies
 * no keys.
 * @param before - The preceding retained or working portion.
 * @param patch - A copied record with its explicit clear keys.
 * @returns The merged record, leaving the inputs intact.
 */
export function overlayRecord(before: unknown, patch: Record<string, unknown>): Record<string, unknown> {
  if (!isPlainObject(before)) return removeUndefined(patch, MERGE_REMOVE_UNDEFINED_OPTIONS);
  const result = { ...before };
  for (const key of Object.keys(patch)) {
    const value = patch[key];
    if (value === undefined) delete result[key];
    else setDataProperty(result, key, isPlainObject(value) ? overlayRecord(getOwnProperty(before, key), value) : value);
  }
  return result;
}
