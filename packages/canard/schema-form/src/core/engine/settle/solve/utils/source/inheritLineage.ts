import type { DeclarationKey } from '../../../types/address';
import type { LineageCounts, SolveInput } from '../../../types/solve';
import type { FieldSource } from '../../../types/sourceState';
import { isWithinPath } from '../../../utils/operation/isWithinPath';

/**
 * Combine inherited charges coordinatewise for one current occurrence.
 * @param input - Existing lifetimes and effective write lineage
 * @param source - Bound position, potentially allocated by the current solve
 * @param parent - Counts inherited from the enclosing creation
 * @returns Calculation-owned counts for this binding
 */
export const inheritLineage = (
  input: SolveInput,
  source: FieldSource,
  parent: LineageCounts | undefined,
): Map<DeclarationKey, number> => {
  const existing =
    source.instance === undefined
      ? undefined
      : input.lineage.get(source.instance);
  const counts = new Map(source.instance === undefined ? parent : existing);
  for (const write of input.provenance) {
    if (!isWithinPath(write.path, source.path)) continue;
    for (const [declaration, value] of write.inheritedCounts)
      counts.set(declaration, Math.max(value, counts.get(declaration) ?? 0));
  }
  return counts;
};
