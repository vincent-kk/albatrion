import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { sameValue } from '../../../../utils/compute/sameValue';
import { isPlainValueObject } from '../../../utils/readings/isPlainValueObject';

/**
 * Keep the previously published object for every part of a value that did not change.
 * @param previous - Value published before; any JSON-like value or absence
 * @param next - Value to publish now; never mutated, also when it is frozen
 * @returns `previous` when the two are equal; otherwise `next`, or a new array or plain
 * object of the same contents whose unchanged entries are the previous entries
 */
export function shareUnchangedEntries(
  previous: unknown,
  next: unknown,
): unknown {
  if (sameValue(previous, next)) return previous;
  if (isArray(previous) && isArray(next)) {
    let isShared = false;
    const items = next.map((item, index) => {
      const kept = shareUnchangedEntries(previous[index], item);
      if (kept !== item) isShared = true;
      return kept;
    });
    return isShared ? items : next;
  }
  if (!isPlainValueObject(previous) || !isPlainValueObject(next)) return next;
  let isShared = false;
  const entries = {};
  for (const key of Object.keys(next)) {
    const item = next[key];
    const kept = shareUnchangedEntries(
      hasOwnProperty(previous, key) ? previous[key] : undefined,
      item,
    );
    if (kept !== item) isShared = true;
    Object.defineProperty(entries, key, {
      value: kept,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return isShared ? entries : next;
}
