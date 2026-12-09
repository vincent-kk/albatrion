import { readParentPointerEnd } from '@/schema-form/helpers/jsonPointer';

import type { ProjectedField } from '../../types/projectedField';
import { isAtOrBelow } from '../selection/isAtOrBelow';
import { selectProjectedChildren } from './utils/selectProjectedChildren';

/**
 * Check whether a selected terminal owns the data at a descendant address.
 * @param root - Current projection after predecessor equations
 * @param pointer - Bound equation target
 * @returns True when the address is strictly inside a live terminal's payload
 */
export function hasOpaqueAncestor(
  root: ProjectedField,
  pointer: string,
): boolean {
  const pending = [root];
  const parentEnd = readParentPointerEnd(pointer, pointer.length);
  for (const field of pending) {
    if (!field.isLive || field.pointer === pointer) continue;
    if (!isAtOrBelow(field.pointer, pointer)) continue;
    if (field.strategy === 'terminal' && !field.isClosing) return true;
    if (field.pointer.length < parentEnd)
      pending.push(...selectProjectedChildren(field, pointer, 'discovery'));
  }
  return false;
}
