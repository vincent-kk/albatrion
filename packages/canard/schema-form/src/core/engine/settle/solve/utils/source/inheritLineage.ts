import type {
  ChargeIdentity,
  LineageCounts,
  MutableLineage,
} from '../../../types/budget';
import type { SolveInput } from '../../../types/solve';
import type { FieldSource } from '../../../types/sourceState';
import { mergeLineageCounts } from '../../../utils/budget/mergeLineageCounts';
import { isWithinPath } from '../../../utils/readings/isWithinPath';

/**
 * Combine inherited charges coordinatewise for one current occurrence.
 * @param input - Existing lifetimes and effective write lineage
 * @param source - Bound position, potentially allocated by the current solve
 * @param parent - Counts inherited from the enclosing creation
 * @param compareOrigins - Canonical lifetime order for competing causes
 * @returns Calculation-owned counts for this binding
 */
export const inheritLineage = (
  input: SolveInput,
  source: FieldSource,
  parent: LineageCounts<ChargeIdentity> | undefined,
  compareOrigins: (left: ChargeIdentity, right: ChargeIdentity) => number,
): MutableLineage<ChargeIdentity> => {
  const existing =
    source.instance === undefined
      ? undefined
      : input.lineage.get(source.instance);
  const counts: MutableLineage<ChargeIdentity> = new Map();
  mergeLineageCounts(
    counts,
    source.instance === undefined ? parent : existing,
    compareOrigins,
  );
  for (const write of input.provenance) {
    if (!isWithinPath(write.path, source.path)) continue;
    mergeLineageCounts(counts, write.inheritedCounts, compareOrigins);
  }
  return counts;
};
