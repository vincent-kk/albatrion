import type { ChildContribution, ProjectionRecipes } from './projectionRecipe';

/**
 * Find children that must contribute fresh data or selection to any new parent version.
 * @param contributions - Projected bindings chosen at this boundary
 * @param recipes - Available proof of stable scalar leaf replay
 * @returns Their authored positions
 */
export function indexReplayChildren(
  contributions: readonly ChildContribution[],
  recipes: ProjectionRecipes,
): ReadonlySet<number> {
  const result = new Set<number>();
  for (const [index, child] of contributions.entries())
    if (requiresChildReplay(recipes, child.field)) result.add(index);
  return result;
}

/** Identify a child whose fresh version may require evaluating its binding again. */
export function requiresChildReplay(
  recipes: ProjectionRecipes,
  field: ChildContribution['field'],
): boolean {
  const recipe = recipes.get(field);
  if (recipe?.isStableLeaf) return false;
  const branch = recipe?.branch;
  const positions = (branch?.objectRoutes ?? branch?.arrayRoutes)?.pointerPositions;
  return !positions || positions.has(undefined) || branch?.replayChildren.size !== 0;
}
