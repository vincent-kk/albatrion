import { isSameValueZero } from '@/common-utils/libs/isSameValueZero';

import { compareChildren } from './compareGraph/compareChildren';
import { openCursor } from './compareGraph/openCursor';

/**
 * Compares a graph in depth-first order, suspending each container at its next child.
 * @param left - First value.
 * @param right - Second value.
 * @param omits - Object keys excluded at every level, or null for all keys.
 * @param stable - Whether to observe hidden keys, holes, and raw view bytes.
 * @returns Whether all observed state matches.
 */
export function compareGraph(
  left: unknown,
  right: unknown,
  omits: Set<PropertyKey> | null,
  stable: boolean,
): boolean {
  if (isSameValueZero(left, right)) return true;
  if (
    left === null ||
    right === null ||
    typeof left !== 'object' ||
    typeof right !== 'object'
  )
    return false;

  const root = openCursor(left, right, omits, stable);
  return typeof root === 'boolean'
    ? root
    : compareChildren(root, left, right, omits, stable);
}
