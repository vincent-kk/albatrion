import type { Slot } from '../types';

/**
 * Remove operation-local charges from all sources chosen for publication.
 * @param slot - Stored occurrence and its owned subtree.
 */
export function clearLineages(slot: Slot): void {
  if (slot.lineage.size > 0) slot.lineage = new Map();
  for (const child of slot.children.values()) clearLineages(child);
  for (const child of slot.itemChildren?.values() ?? []) clearLineages(child);
}
