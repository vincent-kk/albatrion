import type {
  ChargeIdentity,
  LineageCounts,
  MutableLineage,
} from '../../types/budget';

/**
 * Inherit an additional cause of a created lifetime.
 * @param target - Path counts and origins of the lifetime being created.
 * @param cause - Effective write, replacement or charged demand creating it.
 * @param compare - Canonical ordering of mounted or provisional lifetimes.
 */
export function mergeLineageCounts<Identity extends ChargeIdentity>(
  target: MutableLineage<Identity>,
  cause: LineageCounts<Identity> | undefined,
  compare: (left: Identity, right: Identity) => number,
): void {
  if (!cause) return;
  for (const [declaration, count] of cause)
    target.set(declaration, Math.max(target.get(declaration) ?? 0, count));
  if (!cause.origins?.size) return;
  const origins = (target.origins ??= new Map());
  for (const [declaration, origin] of cause.origins) {
    const previous = origins.get(declaration);
    if (previous === undefined || compare(origin, previous) < 0)
      origins.set(declaration, origin);
  }
}
