import { isPlainObject } from '@winglet/common-utils/filter';

import type { ModelValue } from '../../../../types/modelData';
import { mergeObjectValue } from '../../../../utils/writes/mergeObjectValue';
import { setMergedKey } from '../../../../utils/writes/setMergedKey';

/**
 * Evaluate the two views of a data-only patch together when output omits retained source.
 * @param previous - Working reading, including only output supplied by earlier writes
 * @param retained - Raw portion that keeps unnamed data keys
 * @param patch - Named keys to overlay, or a whole replacement
 * @returns Comparison and stored values after overlaying the same patch
 */
export function mergeDataValue(
  previous: ModelValue,
  retained: ModelValue,
  patch: ModelValue,
): { value: ModelValue; stored: ModelValue } {
  if (!isPlainObject<Readonly<Record<string, ModelValue>>>(patch))
    return { value: patch, stored: patch };
  if (previous === retained) {
    const value = mergeObjectValue(previous, patch);
    return { value, stored: value };
  }
  const base = isPlainObject<Readonly<Record<string, ModelValue>>>(retained)
    ? retained
    : {};
  const stored = { ...base };
  const value = mergeObjectValue(previous, patch, (entry, update, key) => {
    const merged = mergeDataValue(entry, base[key], update);
    setMergedKey(stored, key, merged.stored);
    return merged.value;
  });
  return { value, stored };
}
