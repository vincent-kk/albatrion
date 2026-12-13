import type { OrderedContributions } from './OrderedContributions';
import { requiresChildReplay } from './indexReplayChildren';
import type { ProjectionRecipes } from './projectionRecipe';

/**
 * Update the replay eligibility of only the replaced child contributions.
 * @param before - Ordinals that required renewal before the candidate edit
 * @param children - Current ordered contribution version
 * @param changed - Ordinals reprojected against the last candidate
 * @param recipes - Evidence for each child that now supplies its position
 * @returns Updated eligibility, sharing the previous set when all flags agree
 */
export function patchReplayChildren(
  before: ReadonlySet<number>,
  children: OrderedContributions,
  changed: readonly number[],
  recipes: ProjectionRecipes,
): ReadonlySet<number> {
  let next: Set<number> | undefined;
  for (const ordinal of changed) {
    const child = children.at(ordinal);
    const needsReplay = child !== undefined && requiresChildReplay(recipes, child.field);
    if (needsReplay === before.has(ordinal)) continue;
    next ??= new Set(before);
    if (needsReplay) next.add(ordinal);
    else next.delete(ordinal);
  }
  return next ?? before;
}
