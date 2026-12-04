import { parsePointerSegments } from '@/schema-form/helpers/jsonPointer';

import type { ModelObject } from '../../../types/modelObject';
import { isAtOrBelow } from '../../selection/isAtOrBelow';
import { indexReplayChildren } from './indexReplayChildren';
import type {
  BranchRecipe,
  ChildContribution,
  ProjectionChange,
  ProjectionRecipes,
} from './projectionRecipe';

/**
 * Replay the dirty object routes and routes with new version-specific identities.
 * @param branch - Stable accepted parent and ordered child bindings
 * @param change - Affected direct and descendant contributions
 * @param recipes - Current field-owned repair evidence
 * @param object - Accepted source for this branch now
 * @param project - The common replay entry for a chosen contribution
 * @returns Ordered contributions and the replay index for their next version
 */
export function repairBranchContributions(
  branch: BranchRecipe,
  change: ProjectionChange,
  recipes: ProjectionRecipes,
  object: ModelObject | undefined,
  project: (child: ChildContribution) => ChildContribution,
): {
  contributions: readonly ChildContribution[];
  replayChildren: ReadonlySet<number>;
} {
  if (!branch.objectRoutes || !Object.is(branch.objectInput, object) ||
      change.decision !== undefined) {
    const contributions = branch.contributions.map(project);
    return {
      contributions,
      replayChildren: indexReplayChildren(contributions, recipes),
    };
  }
  const reach = new Set(branch.replayChildren);
  const container = branch.facts.pointer;
  const offset = parsePointerSegments(container).length;
  for (const pointer of change.targets) {
    if (!isAtOrBelow(container, pointer)) continue;
    const name = parsePointerSegments(pointer)[offset];
    if (typeof name !== 'string') continue;
    for (const index of branch.objectRoutes.positions.get(name) ?? []) reach.add(index);
  }
  const contributions = branch.contributions.slice();
  const replayChildren = new Set(branch.replayChildren);
  for (const ordinal of [...reach].sort((left, right) => left - right)) {
    const contribution = project(contributions[ordinal]);
    contributions[ordinal] = contribution;
    if (recipes.get(contribution.field)?.projectLeaf) replayChildren.delete(ordinal);
    else replayChildren.add(ordinal);
  }
  return { contributions, replayChildren };
}

