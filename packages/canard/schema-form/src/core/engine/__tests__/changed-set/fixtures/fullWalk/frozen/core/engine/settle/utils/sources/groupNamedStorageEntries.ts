// Frozen for judge W from src/core/engine/settle/utils/sources/groupNamedStorageEntries.ts at 544b08ba1.
import type { BlueprintChildEntry, BlueprintNode } from '@/schema-form/core/engine/blueprint';

/**
 * Group declared properties by their shared source slot.
 * @param templates - Potential parent layouts in authored order
 * @returns Authored edges at each named slot, in first declaration order
 */
export function groupNamedStorageEntries(templates: readonly BlueprintNode[]) {
  const entries = new Map<string, BlueprintChildEntry[]>();
  for (const template of templates) {
    for (const entry of template.childEntries) {
      const group = entries.get(entry.name);
      if (group) group.push(entry);
      else entries.set(entry.name, [entry]);
    }
  }
  return entries;
}
