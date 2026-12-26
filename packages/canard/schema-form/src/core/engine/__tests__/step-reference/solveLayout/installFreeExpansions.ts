import { createLineage } from '../createLineage';
import { createSlot } from '../createSlot';
import type { Field, Lineage } from '../types';
import type { ArrayExpansion } from './readArrayExpansions';

/**
 * Expose free array positions before collecting the next recursive layer.
 * @param root - Root of the layout receiving the new positions.
 * @param pending - Free expansions in layout preorder.
 * @param allocate - Supplies identities in that order.
 * @param lineage - Effective write ancestry of this Solve.
 * @param counts - Extent charges already spent by each array occurrence.
 */
export function installFreeExpansions(
  root: Field,
  pending: readonly ArrayExpansion[],
  allocate: () => number,
  lineage: Lineage,
  counts: Map<number, number>,
): void {
  const byOwner = new Map(
    pending.map((expansion) => [expansion.field, expansion]),
  );
  visit(root);

  /**
   * Complete earlier installed subtrees before appending new numeric positions.
   * @param field - Next owner in the current layout.
   */
  function visit(field: Field): void {
    for (const child of field.children) visit(child);
    const expansion = byOwner.get(field);
    if (!expansion) return;
    const { slots, items, count, extent } = expansion;
    const inherited = createLineage([field.slot.lineage, lineage]);
    for (let index = slots.size; index < extent; index++)
      slots.set(String(index), createSlot(items, allocate, inherited));
    counts.set(field.slot.id, count);
  }
}
