import { createLineage } from '../createLineage';
import { createSlot } from '../createSlot';
import type { Lineage } from '../types';
import type { ArrayExpansion } from './readArrayExpansions';

/**
 * Expose free array positions before collecting the next recursive layer.
 * @param pending - Free expansions in layout preorder.
 * @param allocate - Supplies identities in that order.
 * @param lineage - Effective write ancestry of this Solve.
 * @param counts - Extent charges already spent by each array occurrence.
 */
export function installFreeExpansions(
  pending: readonly ArrayExpansion[],
  allocate: () => number,
  lineage: Lineage,
  counts: Map<number, number>,
): void {
  for (const { field, slots, items, count, extent } of pending) {
    const inherited = createLineage([field.slot.lineage, lineage]);
    for (let index = slots.size; index < extent; index++)
      slots.set(String(index), createSlot(items, allocate, inherited));
    counts.set(field.slot.id, count);
  }
}
