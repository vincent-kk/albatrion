import { getItemEntries } from '../../../blueprint';
import type { BlueprintChildEntry, BlueprintNode } from '../../../blueprint';

/**
 * Find the authored bindings that may store a child across the parent's layout alternatives.
 * @param templates - Parent's potential layouts in authored order
 * @param token - Named property or numeric position in its own address space
 * @returns Unique entries by storage template in authored order
 */
export function readStorageEntries(
  templates: readonly BlueprintNode[],
  token: string | number,
): readonly BlueprintChildEntry[] {
  const entries = new Map<number, BlueprintChildEntry>();
  for (const template of templates) {
    if (template.strategy !== 'branch') continue;
    template.materializeChildren?.();
    if (typeof token === 'number') {
      for (const entry of getItemEntries(template, token))
        if (!entries.has(entry.node.id)) entries.set(entry.node.id, entry);
    } else {
      for (const entry of template.childEntries)
        if (entry.name === token && !entries.has(entry.node.id))
          entries.set(entry.node.id, entry);
    }
  }
  return [...entries.values()];
}
