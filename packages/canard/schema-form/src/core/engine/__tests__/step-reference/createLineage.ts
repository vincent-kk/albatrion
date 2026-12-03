import { compareBudgetPaths } from './compareBudgetPaths';
import type { ChargeOrigin, Lineage } from './types';

/** A charge admitted on the layer that creates a lifetime. */
interface BirthCharge {
  /** Authored declaration being charged. */
  declaration: number;
  /** Its admitted chain count. */
  count: number;
  /** Its inherited or newly established origin. */
  origin: ChargeOrigin;
}

/**
 * Join the ancestry carried by all creators and an optional admitted charge.
 * @param creators - Lineages of the owner, effective writes, or allocating write.
 * @param charge - Admitted charge contributing to the birth, when present.
 * @returns Maximal counts and earliest frozen origins, independently by declaration.
 */
export function createLineage(
  creators: Iterable<Lineage | undefined>,
  charge?: BirthCharge,
): Lineage {
  const lineage: Lineage = new Map();
  for (const creator of creators) {
    if (!creator) continue;
    for (const [rule, count] of creator)
      lineage.set(rule, Math.max(lineage.get(rule) ?? 0, count));
    for (const [rule, origin] of creator.origins ?? [])
      joinOrigin(lineage, rule, origin);
  }
  if (charge) {
    const { declaration, count, origin } = charge;
    lineage.set(declaration, Math.max(lineage.get(declaration) ?? 0, count));
    joinOrigin(lineage, declaration, origin);
  }
  return lineage;
}

/**
 * Keep the earliest first charge in this declaration coordinate.
 * @param lineage - Lineage being created.
 * @param rule - Authored declaration.
 * @param origin - One creator's first charge.
 */
function joinOrigin(
  lineage: Lineage,
  rule: number,
  origin: ChargeOrigin,
): void {
  const origins = (lineage.origins ??= new Map());
  const previous = origins.get(rule);
  if (
    !previous ||
    (compareBudgetPaths(origin.address, previous.address) ||
      origin.layer - previous.layer) < 0
  )
    origins.set(rule, origin);
}
