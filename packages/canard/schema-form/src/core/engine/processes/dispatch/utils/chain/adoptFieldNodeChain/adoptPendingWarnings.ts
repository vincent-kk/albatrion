import { isArray } from '@winglet/common-utils/filter';

import { indexFieldNodeWarning } from '../../../../../structures/record';
import type { FieldNodeRuntime } from '../../../../../structures/record';

/**
 * Keep the warnings a retired tree had not delivered, indexed by the data path in their keys.
 * @param previous - Runtime of the retired tree
 * @param next - Runtime that delivers them from now on
 */
export const adoptPendingWarnings = <Self>(
  previous: FieldNodeRuntime<Self>,
  next: FieldNodeRuntime<Self>,
): void => {
  if (previous.pendingWarningRecords)
    for (const [key, record] of previous.pendingWarningRecords) {
      const parts: unknown =
        record.path === undefined ? undefined : JSON.parse(key);
      indexFieldNodeWarning(
        next,
        key,
        isArray(parts) && typeof parts[1] === 'string' ? parts[1] : undefined,
        record,
      );
    }
};
