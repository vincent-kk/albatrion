import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isRecord } from './isRecord';
import { readOriginAddress } from './readOriginAddress';
import type { Field, State, Value } from './types';

/**
 * Read a field's original data, following edited positions at each array boundary.
 * @param target - The existing field occurrence selected by the caller.
 * @param snapshot - Raw input of the latest load.
 * @param origins - Original entries in changed array layouts.
 * @returns Original value of the target, including absence.
 */
export function readResetValue(
  target: Field,
  snapshot: Value,
  origins: State['arrayOrigins'],
): Value {
  const { parent, name, itemIndex } = target;
  if (!parent) return snapshot;
  const value = readResetValue(parent, snapshot, origins);
  if (itemIndex !== undefined) {
    const items = origins?.get(readOriginAddress(parent)) ?? value;
    return Array.isArray(items) ? items[itemIndex] : undefined;
  }
  return isRecord(value) && hasOwnProperty(value, name)
    ? value[name]
    : undefined;
}
