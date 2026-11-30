import { isPlainObject } from '@winglet/common-utils/filter';

import type { ModelValue } from '../../../types/modelData';

/**
 * Overlay an explicit named-key merge on a working value before equality.
 * @param previous - Current reading at the target
 * @param patch - Raw caller merge input
 * @returns Complete effective comparison value
 */
export function mergeWorkingValue(
  previous: ModelValue,
  patch: ModelValue,
): ModelValue {
  if (!isPlainObject<Readonly<Record<string, ModelValue>>>(patch)) return patch;
  const base = isPlainObject<Readonly<Record<string, ModelValue>>>(previous)
    ? previous
    : {};
  const merged = Object.fromEntries(
    Object.getOwnPropertyNames(patch).map((key) => [
      key,
      mergeWorkingValue(base[key], patch[key]),
    ]),
  );
  return { ...base, ...merged };
}
