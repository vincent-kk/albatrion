import type { Lineage } from './types';

/**
 * Inherit all declarations from an additional cause of the same creation.
 * @param target - Working lineage receiving the strongest count and earliest origin.
 * @param cause - Lineage of a write or charged demand that created the lifetime.
 */
export function mergeLineage(target: Lineage, cause: Lineage): void {
  for (const [rule, count] of cause)
    target.set(rule, Math.max(target.get(rule) ?? 0, count));
  if (!cause.origins?.size) return;
  const origins = (target.origins ??= new Map());
  for (const [rule, origin] of cause.origins)
    origins.set(rule, Math.min(origins.get(rule) ?? origin, origin));
}
