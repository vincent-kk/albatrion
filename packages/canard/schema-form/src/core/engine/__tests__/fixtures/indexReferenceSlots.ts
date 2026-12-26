import type { Field } from '../step-reference/types';

/**
 * Resolve a reference layout's lifetimes to their own storage slots.
 * @param fields - Addressed fields of a successful reference commit.
 * @returns The unique local slot for each storage lifetime in the layout.
 */
export function indexReferenceSlots(fields: readonly Field[]) {
  const slots = new Map<number, number>();
  for (const { slot } of fields) {
    if (slots.has(slot.instance))
      throw new Error('Ambiguous reference slot for lifetime ' + slot.instance);
    slots.set(slot.instance, slot.id);
  }
  return slots;
}
