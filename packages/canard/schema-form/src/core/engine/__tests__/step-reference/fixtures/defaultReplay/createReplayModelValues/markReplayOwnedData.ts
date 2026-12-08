import { EMPTY_ARRAY, EMPTY_OBJECT } from '@winglet/common-utils/constant';
import { isArray, isBlob, isDate, isFile, isPlainObject } from '@winglet/common-utils/filter';


import type { ReplayModelValueAudit } from '../types/ReplayModelValueAudit';

/**
 * Mark the root and own data members of plain model containers by identity.
 * @param root - Caller data or a producer's exact returned value
 * @param producer - Provenance label for newly marked object identities
 * @param marks - Scene-owned map receiving the closed set of model identities
 * @param callerSupplied - Whether the caller itself supplied the shared reference
 * @param audit - Optional producer leaf evidence
 * @returns Whether an unsupported non-plain leaf remains unowned
 */
export function markReplayOwnedData(
  root: unknown, producer: string, marks: WeakMap<object, string>, callerSupplied = false, audit?: ReplayModelValueAudit,
): boolean {
  let hasUnownedLeaf = false;
  const pending = [root];
  while (pending.length) {
    const value = pending.pop();
    if (!value || typeof value !== 'object' || marks.has(value)) continue;
    if (!callerSupplied && (value === EMPTY_OBJECT || value === EMPTY_ARRAY)) continue;
    if (!isArray(value) && !isPlainObject(value)) {
      const constructorName = Object.getPrototypeOf(value)?.constructor?.name ?? '<anonymous>';
      const allowed = (constructorName === 'Date' && isDate(value)) ||
        (constructorName === 'File' && isFile(value)) || (constructorName === 'Blob' && isBlob(value));
      if (!callerSupplied && !allowed) {
        hasUnownedLeaf = true;
        audit?.rejectedLeaves.push({ producer, constructorName });
        continue;
      }
      if (!callerSupplied) audit?.nonPlainLeaves.push({ producer, constructorName });
      marks.set(value, producer);
      continue;
    }
    marks.set(value, producer);
    for (const key of Reflect.ownKeys(value)) {
      const property = Object.getOwnPropertyDescriptor(value, key);
      if (property && 'value' in property) pending.push(property.value);
    }
  }
  return hasUnownedLeaf;
}
