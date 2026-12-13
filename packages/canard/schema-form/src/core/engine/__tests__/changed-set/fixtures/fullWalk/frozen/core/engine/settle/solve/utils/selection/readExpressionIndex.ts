// Frozen for judge W from src/core/engine/settle/solve/utils/selection/readExpressionIndex.ts at 544b08ba1.
import type { Blueprint, BlueprintExpression } from '@/schema-form/core/engine/blueprint';

/** Blueprint expressions are immutable and shared by Solve and its completed view. */
const byBlueprint = new WeakMap<Blueprint, ReadonlyMap<string, BlueprintExpression>>();

/**
 * Read compiled controls by authored location without rescanning the form's expressions.
 * @param blueprint - Immutable analysis that owns the compiled controls
 * @returns Shared expression lookup for each occurrence binding on that blueprint
 */
export function readExpressionIndex(
  blueprint: Blueprint,
): ReadonlyMap<string, BlueprintExpression> {
  const previous = byBlueprint.get(blueprint);
  if (previous) return previous;
  const index = new Map(blueprint.expressions.map((entry) => [entry.schemaPath, entry]));
  byBlueprint.set(blueprint, index);
  return index;
}
