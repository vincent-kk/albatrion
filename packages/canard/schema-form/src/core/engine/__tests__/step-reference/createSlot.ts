import { arraySlots } from './arraySlots';
import { createLineage } from './createLineage';
import { isArrayTemplate } from './isArrayTemplate';
import type { Lineage, Slot, Template } from './types';

/** A finite placeholder at repetition of a shape on the current template chain. */
interface DeferredSlot extends Slot {
  /** Children will be allocated from data or when their conditional field admits them. */
  pendingChildren?: true;
}

/**
 * Install an empty source shape up to the next recursive edge.
 * @param template - Structural schema for the field.
 * @param allocate - Returns the next unused structural ID.
 * @param lineage - Counts from the reaction which created this subtree.
 * @param target - Existing empty placeholder whose declaration has become live or received data.
 * @param ancestors - Shapes already encountered from the root through the owning parent.
 * @param reserve - Reserve descendants, or the entire initial layout, before their births.
 * @returns The allocated or expanded slot.
 */
export function createSlot(
  template: Template,
  allocate: () => number,
  lineage: Lineage,
  target?: Slot,
  ancestors?: ReadonlySet<string>,
  reserve?: 'all' | 'children',
): Slot {
  const parents = new Set(ancestors);
  const birth = createLineage([lineage]);
  return populate(template, target, reserve === 'all');

  /**
   * Allocate ordinary children or defer a repeated shape without changing its address.
   * @param shape - Template for the current slot.
   * @param existing - Previously allocated placeholder to populate in place.
   * @param pending - Whether the lifetime is still a structural reservation.
   * @returns Slot with all children through its next back edge.
   */
  function populate(
    shape: Template,
    existing?: Slot,
    pending = reserve !== undefined,
  ): Slot {
    const id = existing?.id ?? allocate();
    const slot: DeferredSlot = existing ?? {
      id,
      instance: id,
      raw: undefined,
      children: new Map(),
      lineage: birth,
      ...(pending && { birthPending: true }),
    };
    const key = shape.recursionKey;
    const repeats = key !== undefined && parents.has(key);
    if (!existing && repeats) {
      slot.pendingChildren = true;
      return slot;
    }
    delete slot.pendingChildren;
    if (key !== undefined) parents.add(key);
    if (shape.properties.size > 0 && isArrayTemplate(shape))
      slot.itemChildren ??= new Map();
    for (const [name, child] of shape.properties)
      if (!slot.children.has(name)) slot.children.set(name, populate(child));
    const items = arraySlots(slot);
    shape.prefixItems?.forEach((item, index) => {
      const name = String(index);
      if (!items.has(name)) items.set(name, populate(item));
    });
    if (key !== undefined && !repeats) parents.delete(key);
    return slot;
  }
}
