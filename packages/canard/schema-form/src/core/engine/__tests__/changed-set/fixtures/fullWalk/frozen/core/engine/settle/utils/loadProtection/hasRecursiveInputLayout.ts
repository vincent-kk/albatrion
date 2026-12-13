// Frozen for judge W from src/core/engine/settle/utils/loadProtection/hasRecursiveInputLayout.ts at 544b08ba1.
import type { BlueprintNode } from '@/schema-form/core/engine/blueprint';
import { getHostDerived } from '../../../utils/cache/derivedRecords';

/**
 * Check whether a template can reach a recursive layout without materializing it.
 * @param template - Template in the finite published graph
 * @param ancestors - Active template path, so shared acyclic children do not count as cycles
 * @returns Whether the template or any declared candidate can expand recursively
 */
export function hasRecursiveInputLayout(
  template: BlueprintNode,
  ancestors?: Set<BlueprintNode>,
): boolean {
  if (template.materializeChildren || ancestors?.has(template)) return true;
  const memo = getHostDerived<'hasRecursiveInputLayout', boolean>(template);
  if (memo.hasRecursiveInputLayout !== undefined)
    return memo.hasRecursiveInputLayout;
  const path: Set<BlueprintNode> = ancestors ?? new Set();
  path.add(template);
  const visit = (child: BlueprintNode) => hasRecursiveInputLayout(child, path);
  const isRecursive =
    template.childEntries.some(({ node }) => visit(node)) ||
    (template.itemCandidates
      ? template.itemCandidates.some(visit)
      : template.item !== undefined && visit(template.item)) ||
    (template.prefixItemCandidates
      ? template.prefixItemCandidates.some((items) => items.some(visit))
      : template.prefixItems?.some(visit) === true);
  path.delete(template);
  return (memo.hasRecursiveInputLayout = isRecursive);
}
