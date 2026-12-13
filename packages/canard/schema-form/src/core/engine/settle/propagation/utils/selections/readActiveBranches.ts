import type { ContributionInput } from '../../../types/engineContract/formInput';
import type { SchemaSite } from '../../../types/engineContract/formEngine';

/**
 * Find oneOf groups with several selected internally gated branches.
 * @param selected - The canonical selected contributions in authored order.
 * @returns A frozen array of groups with distinct branch positions in contribution order, or undefined.
 */
export function readActiveBranches(selected: readonly ContributionInput[]): SchemaSite['activeGatedBranches'] {
  const arrays = new Map<string, number[]>();
  for (const { gatedBranch } of selected) {
    if (!gatedBranch) continue;
    const { schemaPath, position } = gatedBranch;
    const branches = arrays.get(schemaPath) ?? [];
    if (!branches.includes(position)) branches.push(position);
    arrays.set(schemaPath, branches);
  }
  if (!arrays.size) return undefined;
  const groups = [];
  for (const [schemaPath, branches] of arrays)
    if (branches.length > 1) groups.push(Object.freeze({ schemaPath, branches: Object.freeze(branches) }));
  return groups.length ? Object.freeze(groups) : undefined;
}
