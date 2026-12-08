// Frozen for judge W from src/core/engine/settle/utils/budget/createLineage.ts at 544b08ba1.
import type {
  LineageCharge,
  LineageCounts,
  MutableLineage,
} from '@/schema-form/core/engine/settle/types/budget';
import { mergeLineageCounts } from './mergeLineageCounts';

/** Ancestry of an input with no causative charges. */
const EMPTY: LineageCounts = new Map();

/**
 * Join the ancestry of every creator and any admitted charge that creates the place.
 * @param creators - Lineages of an effective write or of a Solve birth's owner and step.
 * @param charge - Admitted charge funding a recursive birth or carried by a firing.
 * @returns The maximum count and earliest frozen origin in each declaration coordinate.
 */
export function createLineage(
  creators: Iterable<LineageCounts | undefined>,
  charge?: LineageCharge,
): LineageCounts {
  let first: LineageCounts | undefined;
  let joined: MutableLineage | undefined;
  for (const cause of creators) {
    if (!cause || (!cause.size && !cause.origins?.size)) continue;
    if (!first) first = cause;
    else {
      joined ??= new Map();
      mergeLineageCounts(joined, cause);
    }
  }
  if (charge) {
    joined ??= new Map();
    const entry: MutableLineage = new Map([[charge.declaration, charge.count]]);
    entry.origins = new Map([[charge.declaration, charge.origin]]);
    mergeLineageCounts(joined, entry);
  }
  if (!joined) return first ?? EMPTY;
  if (first) mergeLineageCounts(joined, first);
  return joined;
}
