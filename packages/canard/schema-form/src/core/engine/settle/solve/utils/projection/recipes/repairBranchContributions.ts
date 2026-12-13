import { parsePointerSegments, readFormattedPointerSegment } from '@/schema-form/helpers/jsonPointer';
import type { ModelObject } from '../../../types/modelObject';
import { isAtOrBelow } from '../../selection/isAtOrBelow';
import type { OrderedContributions } from './OrderedContributions';
import { indexReplayChildren, requiresChildReplay } from './indexReplayChildren';
import type {
  BranchRecipe,
  ChildContribution,
  ProjectionChange,
  ProjectionRecipes,
} from './projectionRecipe';
import { verifyTrace } from '../../../../../utils/trace/verifyTrace';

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
  contributions: OrderedContributions;
  replayChildren: ReadonlySet<number>;
  refreshed: ReadonlySet<ChildContribution['field']>;
} {
  const positions = (branch.objectRoutes ?? branch.arrayRoutes)?.pointerPositions;
  if (!positions || positions.has(undefined) ||
      (change.decision !== undefined && !change.hasCompleteDecisionTargets) ||
      (branch.kind === 'object' && !verifyTrace([branch.objectInput], [object]))) {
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
  const { contributions } = branch;
  const edits: [number, ChildContribution][] = [];
  let replayEdits: Set<number> | undefined;
  const refreshed = new Set<ChildContribution['field']>();
  for (const ordinal of [...reach].sort((left, right) => left - right)) {
    const before = branch.contributions.at(ordinal);
    if (!before) continue;
    const contribution = project(before);
    if (contribution !== before) edits.push([ordinal, contribution]);
    refreshed.add(contribution.field);
    const requiresReplay = requiresChildReplay(recipes, contribution.field);
    if (requiresReplay !== branch.replayChildren.has(ordinal)) {
      const pending = replayEdits ??= new Set(branch.replayChildren);
      if (requiresReplay) pending.add(ordinal);
      else pending.delete(ordinal);
    }
  }
  return {
    contributions: contributions.patching(edits),
    replayChildren: replayEdits ?? branch.replayChildren,
    refreshed,
  };
}
