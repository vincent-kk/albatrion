import type { FieldPath } from '../../types/address';

/**
 * Test structural ancestry, preserving the distinction between names and indices.
 * @param ancestor - Proposed ancestor address
 * @param path - Address at the same occurrence boundary
 * @returns True for containment, including the same address
 */
export function isWithinPath(ancestor: FieldPath, path: FieldPath): boolean {
  return (
    ancestor.length <= path.length &&
    ancestor.every((token, index) => token === path[index])
  );
}
