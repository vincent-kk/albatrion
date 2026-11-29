import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isRecord } from './isRecord';
import type { Field, Value } from './types';

/**
 * Read the data for a reset in the snapshot's current layout.
 * @param target - The existing field occurrence selected by the caller.
 * @param snapshot - Raw input of the latest load.
 * @returns Snapshot value at the target, including missing input.
 */
export function readResetValue(target: Field, snapshot: Value): Value {
  let value = snapshot;
  for (const name of target.address) {
    if (
      (!isRecord(value) && !Array.isArray(value)) ||
      !hasOwnProperty(value, name)
    )
      return undefined;
    value = Reflect.get(value, name);
  }
  return value;
}
