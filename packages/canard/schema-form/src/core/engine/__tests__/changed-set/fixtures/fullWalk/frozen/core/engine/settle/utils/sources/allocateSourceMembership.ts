// Frozen for judge W from src/core/engine/settle/utils/sources/allocateSourceMembership.ts at 544b08ba1.
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { FieldSource } from '@/schema-form/core/engine/settle/types/sourceState';

/**
 * Attach array membership to a new source before its first field instance is admitted.
 * Compare the empty token by reference to distinguish changed membership without changing source data.
 * @param path - Position or named property of the new source
 * @param parent - Source that owns this slot
 * @returns The nearest item's membership, or no marker for a named path outside an array
 */
export function allocateSourceMembership(
  path: FieldPath,
  parent: FieldSource | undefined,
): Pick<FieldSource, 'itemMembership'> {
  if (typeof path.at(-1) === 'number') return { itemMembership: [] };
  return parent?.itemMembership
    ? { itemMembership: parent.itemMembership }
    : {};
}
