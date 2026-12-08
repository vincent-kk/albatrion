import { EMPTY_ARRAY, EMPTY_OBJECT } from '@winglet/common-utils/constant';
import { isArray, isPlainObject } from '@winglet/common-utils/filter';

/**
 * Mark the root and own data members of plain model containers by identity.
 * @param root - Caller data or a producer's exact returned value
 * @param producer - Provenance label for newly marked object identities
 * @param marks - Scene-owned map receiving the closed set of model identities
 * @param callerSupplied - Whether the caller itself supplied the shared reference
 * @returns Nothing; package-owned empty constants are available for the crossing check
 */
export function markReplayOwnedData(
  root: unknown, producer: string, marks: WeakMap<object, string>, callerSupplied = false,
): void {
  const pending = [root];
  while (pending.length) {
    const value = pending.pop();
    if (!value || typeof value !== 'object' || marks.has(value)) continue;
    if (!callerSupplied && (value === EMPTY_OBJECT || value === EMPTY_ARRAY)) continue;
    marks.set(value, producer);
    if (!isArray(value) && !isPlainObject(value)) continue;
    for (const key of Reflect.ownKeys(value)) {
      const property = Object.getOwnPropertyDescriptor(value, key);
      if (property && 'value' in property) pending.push(property.value);
    }
  }
}
