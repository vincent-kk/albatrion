import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { Proposal } from '../../../../types/proposal';

/**
 * Give a container the proposal may edit: the one that stands if the proposal made it, else a copy, else a new one.
 * @param copies - The containers the proposal may edit; gains the result.
 * @param held - What stands there.
 * @param isList - Whether a list is asked for, or an object.
 * @returns The container, sharing what lies below it with the one that stands.
 */
export function openToEdit(
  copies: Proposal['copies'],
  held: unknown,
  isList: boolean,
): Record<string, unknown> | unknown[] {
  if (isList) {
    if (isArray(held) && copies.has(held)) return held;
    const list: unknown[] = isArray(held) ? held.slice() : [];
    copies.add(list);
    return list;
  }
  if (isPlainObject(held) && copies.has(held)) return held;
  const record: Record<string, unknown> = isPlainObject(held)
    ? { ...held }
    : {};
  copies.add(record);
  return record;
}
