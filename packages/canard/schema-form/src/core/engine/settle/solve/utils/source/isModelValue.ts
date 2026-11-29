import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { ModelValue } from '../../../types/modelData';

/**
 * Check whether a formula returned a value in the model domain.
 * @param value - Result from an authored expression
 * @returns Whether the result is a scalar or acyclic plain compound data
 */
export const isModelValue = (value: unknown): value is ModelValue => {
  const active = new Set<object>();
  const pending: { value: unknown; isExit?: true }[] = [{ value }];
  while (pending.length) {
    const current = pending.pop();
    if (!current) break;
    const item = current.value;
    if (
      item == null ||
      typeof item === 'string' ||
      typeof item === 'number' ||
      typeof item === 'boolean'
    )
      continue;
    if (!isArray(item) && !isPlainObject(item)) return false;
    if (current.isExit) {
      active.delete(item);
      continue;
    }
    if (active.has(item)) return false;
    active.add(item);
    pending.push({ value: item, isExit: true });
    for (const member of Object.values(item)) pending.push({ value: member });
  }
  return true;
};
