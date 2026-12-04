import { parsePointerSegments, readFormattedPointerSegment } from '@/schema-form/helpers/jsonPointer';
import type { ModelObject } from '../../../types/modelObject';
import { isAtOrBelow } from '../../selection/isAtOrBelow';
import type { BranchContributions } from './BranchContributions';
import { indexReplayChildren, requiresChildReplay } from './indexReplayChildren';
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
  contributions: BranchContributions;
  replayChildren: ReadonlySet<number>;
  refreshed: ReadonlySet<ChildContribution['field']>;
} {
  const positions = (branch.objectRoutes ?? branch.arrayRoutes)?.pointerPositions;
  if (!positions || positions.has(undefined) || change.decision !== undefined ||
      (branch.kind === 'object' && !Object.is(branch.objectInput, object))) {
    const children = Array.from(branch.contributions.entries(), project);
    return {
      contributions: branch.contributions.rebinding(children),
      replayChildren: indexReplayChildren(children, recipes),
      refreshed: new Set(children.map(({ field }) => field)),
    };
  }
  const reach = new Set(branch.replayChildren);
  const container = branch.facts.pointer;
  const offset = parsePointerSegments(container).length;
  for (const pointer of change.targets) {
    if (!isAtOrBelow(container, pointer)) continue;
    const token = readFormattedPointerSegment(pointer, offset);
    for (const index of positions.get(token) ?? []) reach.add(index);
  }
  let contributions = branch.contributions;
  const replayChildren = new Set(branch.replayChildren);
  const refreshed = new Set<ChildContribution['field']>();
  for (const ordinal of [...reach].sort((left, right) => left - right)) {
    const before = branch.contributions.at(ordinal);
    if (!before) continue;
    const contribution = project(before);
    contributions = contributions.replacing(ordinal, contribution);
    refreshed.add(contribution.field);
    if (!requiresChildReplay(recipes, contribution.field)) replayChildren.delete(ordinal);
    else replayChildren.add(ordinal);
  }
  return { contributions, replayChildren, refreshed };
}
