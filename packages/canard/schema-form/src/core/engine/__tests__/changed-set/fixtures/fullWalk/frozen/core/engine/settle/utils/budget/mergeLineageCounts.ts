// Frozen for judge W from src/core/engine/settle/utils/budget/mergeLineageCounts.ts at 544b08ba1.
import type { LineageCounts, MutableLineage } from '@/schema-form/core/engine/settle/types/budget';
import { compareFieldPaths } from '../order/compareFieldPaths';

/**
 * Add one cause to a lineage under construction.
 * @param target - Construction-owned ancestry.
 * @param cause - Effective write, enclosing lifetime or admitted charge.
 */
export function mergeLineageCounts(
  target: MutableLineage,
  cause: LineageCounts,
): void {
  for (const [declaration, count] of cause)
    target.set(declaration, Math.max(target.get(declaration) ?? 0, count));
  for (const [declaration, origin] of cause.origins ?? []) {
    const origins = (target.origins ??= new Map());
    const previous = origins.get(declaration);
    if (
      !previous ||
      (compareFieldPaths(origin.path, previous.path) ||
        origin.layer - previous.layer) < 0
    )
      origins.set(declaration, origin);
  }
}
