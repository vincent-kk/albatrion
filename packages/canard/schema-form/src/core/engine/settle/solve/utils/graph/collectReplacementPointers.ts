import { foldAllowedTypes } from '../../../../utils/nodeIdentity/foldAllowedTypes';
import { isTypelessDeclaration } from '../../../../utils/nodeIdentity/isTypelessDeclaration';
import { isAtOrBelow } from '../selection/isAtOrBelow';
import type { ProjectedField } from '../../types/projectedField';
import { compareDeclarations } from '../selection/compareDeclarations';

/**
 * Locate fields whose selection can change which lifetime supplies their raw reads.
 * @param root - Projected declarations, including dormant layout routes.
 * @param rawReads - Exact raw targets read by type selectors in this layout.
 * @param subtreeReads - Hosts whose stored readings include descendant ownership.
 * @returns Pointers where a type selector can introduce a different node type.
 */
export function collectReplacementPointers(
  root: ProjectedField,
  rawReads: ReadonlySet<string>,
  subtreeReads: readonly string[] = [],
): ReadonlySet<string> {
  const pointers = new Set<string>();
  if (rawReads.size === 0 && subtreeReads.length === 0) return pointers;
  const pending = [root];
  for (const { children, declarations, pointer } of pending) {
    pending.push(...children);
    if (!rawReads.has(pointer) &&
      !subtreeReads.some((host) => isAtOrBelow(host, pointer))) continue;
    const possible = declarations
      .filter(
        (entry) =>
          entry.ownTypes &&
          entry.controlHost === undefined &&
          !isTypelessDeclaration(entry),
      )
      .sort(compareDeclarations);
    const kinds = new Set<number>();
    for (const { ownTypes, gates, role, context } of possible) {
      const bits = foldAllowedTypes(ownTypes);
      kinds.add(bits & (bits - 1) ? -1 : bits);
      if (
        gates.length === 0 &&
        role === 'declaration' &&
        context === 'conjunction'
      )
        break;
    }
    if (kinds.size > 1) pointers.add(pointer);
  }
  return pointers;
}
