import { isPlainValueObject } from '@/schema-form/core/engine/settle/utils/readings/isPlainValueObject';

import { isSame } from './isSame';

/**
 * Tell whether a kept output may stand for a new one, the one equality for reusing a previous output object or array
 * (MODEL 140 and the key-order lines: an output is a function of the state, its key order included; the product's
 * sameValue.ts:9-46, mirrored, not imported): equal references or both NaN; two arrays of the same length with equal
 * elements; two plain objects with the same own enumerable keys in the same order and equal values. Any other object
 * is equal only to itself. Descends only where references differ.
 * @param kept - The output kept from an earlier commit, possibly edited by a consumer who holds it.
 * @param next - The output the state defines now.
 * @returns True when `kept` equals `next` in values, key order and key set.
 */
export function isSameOutput(kept: unknown, next: unknown): boolean {
  if (isSame(kept, next)) return true;
  if (Array.isArray(kept) && Array.isArray(next)) {
    if (kept.length !== next.length) return false;
    for (let keptIndex = 0; keptIndex < kept.length; keptIndex++) if (!isSameOutput(kept[keptIndex], next[keptIndex])) return false;
    return true;
  }
  if (!isPlainValueObject(kept) || !isPlainValueObject(next)) return false;
  const keys = Object.keys(kept);
  const nextKeys = Object.keys(next);
  if (keys.length !== nextKeys.length) return false;
  for (let keyIndex = 0; keyIndex < keys.length; keyIndex++)
    if (keys[keyIndex] !== nextKeys[keyIndex] || !isSameOutput(kept[keys[keyIndex]], next[keys[keyIndex]])) return false;
  return true;
}
