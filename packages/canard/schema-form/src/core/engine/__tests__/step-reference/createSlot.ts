import type { Lineage, Slot, Template } from './types';

/**
 * Allocate a field and the property slots known even while it is inactive.
 * @param template - Structural schema for the field.
 * @param allocate - Returns the next unused structural ID.
 * @param lineage - Counts from the reaction which created this subtree.
 * @returns The empty source slot.
 */
export function createSlot(
  template: Template,
  allocate: () => number,
  lineage: Lineage,
): Slot {
  const id = allocate();
  const slot: Slot = {
    id,
    instance: id,
    raw: undefined,
    children: new Map(),
    lineage,
  };
  for (const [name, schema] of template.properties)
    slot.children.set(name, createSlot(schema, allocate, lineage));
  template.prefixItems?.forEach((item, index) =>
    slot.children.set(String(index), createSlot(item, allocate, lineage)),
  );
  return slot;
}
