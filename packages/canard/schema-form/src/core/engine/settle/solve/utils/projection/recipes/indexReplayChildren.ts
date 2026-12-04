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
    if (!recipes.get(child.field)?.projectLeaf) result.add(index);
  return result;
}
