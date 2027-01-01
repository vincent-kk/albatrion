import type { ContributionInput, EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import type { StandingUnit } from '../../../../types/compileUnit';
import type { Standing } from '../../../../../../../../foundations/utils/ranks/standing';
import { findOwner } from '../../../../../../structures/graph/utils/ranks/findOwner';
import type { DeclarationPlace } from '../findStanding';

/** Express a standing in the ranks of the unit, step by step. */
export function climbToRoot(
  unit: StandingUnit,
  { parent, edge, position = 0 }: DeclarationPlace,
  contribution: ContributionInput,
  own: Standing,
): Standing {
  const { compilation, graph } = unit;
  let standing = own;
  let held = edge;
  let at = position;
  // What a parent addresses to a field has the rank of the parent already.
  let isPlaced = contribution.host.climbSteps > 0;
  for (let field = parent; field >= 0; field = graph.parent[field]) {
    if (!isPlaced) standing = compilation.placeStanding(standing, held, at);
    held = findOwner(readOwners(unit, field), held);
    isPlaced = false;
    at = 0;
  }
  return standing;
}

/** Read every edge that brings declarations to a field. */
const readOwners = (
  { drafts, graph, selectionCandidates }: StandingUnit,
  field: number,
): readonly EdgeInput[] =>
  selectionCandidates?.get(graph.slot[field]) ??
  drafts[field].regionEdges ?? [drafts[field].edge];
