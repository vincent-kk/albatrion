// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { ProjectedField } from '../../../../../types/projectedField';
import { isAtOrBelow } from '../selection/isAtOrBelow';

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
  for (const field of pending) {
    if (!field.isLive || field.pointer === pointer) continue;
    if (!isAtOrBelow(field.pointer, pointer)) continue;
    if (field.strategy === 'terminal' && !field.isClosing) return true;
    pending.push(
      ...(field.isClosing ? (field.equationChildren ?? []) : field.children),
    );
  }
  return false;
}
