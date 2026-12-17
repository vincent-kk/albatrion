import type { Slot } from './types';

/**
 * Get the positional storage even when a named key uses the same address.
 * @param slot - Source owner of the array layout.
 * @returns Mutable map of positions in the current array extent.
 */
export function arraySlots(
  slot: Pick<Slot, 'children' | 'itemChildren'>,
): Map<string, Slot> {
  return slot.itemChildren ?? slot.children;
}
