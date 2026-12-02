import { isArray } from '@winglet/common-utils/filter';

import type { ModelValue } from '../../types/modelData';
import { isPlainValueObject } from './isPlainValueObject';

/**
 * Check whether the recognized containers of an input are acyclic.
 * @param value - Caller or authored input; values outside the containers are leaves
 * @param includeHidden - Check retained non-enumerable members of a detached input
 * @returns Whether the result is a scalar or acyclic plain compound data
 */
export const isModelValue = (
  value: unknown,
  includeHidden = false,
): value is ModelValue => {
  const active = new Set<object>();
  const pending: { value: unknown; isExit?: true }[] = [{ value }];
  while (pending.length) {
    const current = pending.pop();
    if (!current) break;
    const item = current.value;
    if (!isArray(item) && !isPlainValueObject(item)) continue;
    if (current.isExit) {
      active.delete(item);
      continue;
    }
    if (active.has(item)) return false;
    active.add(item);
    pending.push({ value: item, isExit: true });
    if (includeHidden || isArray(item)) {
      for (const key of Object.getOwnPropertyNames(item))
        pending.push({ value: Reflect.get(item, key) });
    } else {
      for (const member of Object.values(item)) pending.push({ value: member });
    }
  }
  return true;
};
