// Frozen from 5d8267fd8 for the independent Solve oracle.
import { foldAllowedTypes } from '../../../../../../../utils/nodeIdentity/foldAllowedTypes';
import { isTypelessDeclaration } from '../../../../../../../utils/nodeIdentity/isTypelessDeclaration';
import { isAtOrBelow } from '../selection/isAtOrBelow';
import type { ProjectedField } from '../../../../../types/projectedField';
import { compareDeclarations } from '../selection/compareDeclarations';

/**
 * Locate fields whose selection can change which lifetime supplies their raw reads.
 * @param root - Projected declarations, including dormant layout routes.
 * @param rawReads - Exact raw targets read by type selectors in this layout.
 * @param stored - Inclusive subtrees read by stored-host selectors.
 * @returns Pointers where a type selector can introduce a different node type.
 */
export function collectReplacementPointers(
  root: ProjectedField,
  rawReads: ReadonlySet<string>,
  stored: Iterable<string> = [],
): ReadonlySet<string> {
  const pointers = new Set<string>();
  const hosts = [...stored];
  if (!rawReads.size && !hosts.length) return pointers;
  const pending = [root];
  for (const { children, declarations, pointer } of pending) {
    pending.push(...children);
    if (!(rawReads.has(pointer) || hosts.some((host) => isAtOrBelow(host, pointer)))) continue;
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
