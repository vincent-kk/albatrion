import { arraySlots } from '../arraySlots';
import { createSlot } from '../createSlot';
import type { Lineage, Slot, Template } from '../types';

/**
 * Remove installed members while leaving empty places declared by the tuple schema.
 * @param slot - Array host whose installed extent is being cleared.
 * @param template - Shape declaring the fixed prefix, if any.
 * @param allocate - Fresh identities for emptied fixed places.
 * @param lineage - Counts carried by the write creating those empty places.
 */
export function clearArrayMembership(
  slot: Slot,
  template: Template,
  allocate: () => number,
  lineage: Lineage,
): void {
  const items = arraySlots(slot);
  const extent = slot.itemCount ?? 0;
  for (const name of items.keys()) {
    const index = Number(name);
    const fixed = template.prefixItems?.[index];
    if (!fixed) items.delete(name);
    else if (index < extent)
      items.set(name, createSlot(fixed, allocate, lineage));
  }
  slot.itemCount = undefined;
}
