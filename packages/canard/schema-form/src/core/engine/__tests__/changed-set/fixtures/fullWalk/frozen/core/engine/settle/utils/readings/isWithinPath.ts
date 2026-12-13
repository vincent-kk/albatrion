// Frozen for judge W from src/core/engine/settle/utils/readings/isWithinPath.ts at 544b08ba1.
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';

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
