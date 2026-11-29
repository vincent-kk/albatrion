import type { FoldedSlot } from '../itemFoldState';

/**
 * Remove operation-local charges from all sources chosen for publication.
 * @param slot - Stored occurrence, including the internal sources of dormant folds.
 */
export function clearLineages(slot: FoldedSlot): void {
  if (slot.lineage.size > 0) slot.lineage = new Map();
  for (const child of slot.children.values()) clearLineages(child);
  for (const child of slot.itemChildren?.values() ?? []) clearLineages(child);
  for (const source of slot.itemFold?.retained.values() ?? []) {
    for (const child of source.children.values()) clearLineages(child);
    for (const child of source.itemChildren?.values() ?? [])
      clearLineages(child);
  }
}
