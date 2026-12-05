import type { BlueprintChildEntry, BlueprintNode } from '../../../blueprint';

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
