import { isArray } from '@winglet/common-utils/filter';

import { isPlainValueObject } from '../../../utils/readings/isPlainValueObject';

/**
 * Copy a stored value for a consumer and freeze the copy at every level.
 * Stored sources are shared with the committed store, so freezing them in place would make
 * a later source write into the same object fail.
 * @param value - Stored JSON-like value; arrays and plain objects are copied, anything else returned as is
 * @returns Deeply frozen copy that shares no array or plain object with `value`
 */
export function freezeValueCopy(value: unknown): unknown {
  if (isArray(value)) return Object.freeze(value.map(freezeValueCopy));
  if (!isPlainValueObject(value)) return value;
  const copy = {};
  for (const key of Object.keys(value))
    Object.defineProperty(copy, key, {
      value: freezeValueCopy(value[key]),
      enumerable: true,
    });
  return Object.freeze(copy);
}
