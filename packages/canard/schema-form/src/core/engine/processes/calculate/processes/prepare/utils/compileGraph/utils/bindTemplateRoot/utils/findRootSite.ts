import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../../types/compileUnit';
import { findOwner } from '../../../../../../../structures/graph/utils/ranks/findOwner';

/** Where a declaration stands in a template. */
export interface DeclarationPlace {
  /** The field that holds the edge; -1 for the root of the template. */
  readonly parent: number;
  /** The edge that brings the declaration. */
  readonly edge: EdgeInput;
  /** The tuple position of the edge, where the parent is a list. */
  readonly position?: number;
}

/**
 * Find the root declaration of a template from which a declaration inside it comes. The blueprint below the root can be
 * shared with other places and then carries their ranks, so the rank is first expressed at the root, step by step.
 * @param unit - The template.
 * @param place - Where the declaration stands.
 * @param contribution - The declaration.
 * @returns The index of the root declaration, or -1 where the place decides no order.
 */
export function findRootSite(
  unit: CompileUnit,
  { parent, edge, position = 0 }: DeclarationPlace,
  contribution: ContributionInput,
): number {
  const { compilation, graph, orderQuestions, rootRanks } = unit;
  if (!orderQuestions?.length) return -1;
  let rank = compilation.readRank(contribution);
  let held = edge;
  let at = position;
  // What a parent addresses to a field has the rank of the parent already.
  let isPlaced = contribution.host.climbSteps > 0;
  for (let field = parent; field >= 0; field = graph.parent[field]) {
    if (!isPlaced) rank = compilation.placeRank(rank, held, at);
    held = findOwner(readOwners(unit, field), held);
    isPlaced = false;
    at = 0;
  }
  let found = -1;
  rootRanks!.forEach((root, index) => {
    if (found >= 0 && rootRanks![found].length >= root.length) return;
    if (root.every((step, depth) => step === rank[depth])) found = index;
  });
  return found;
}

/** Read every edge that brings declarations to a field. */
const readOwners = (
  { drafts, graph, selectionCandidates }: CompileUnit,
  field: number,
): readonly EdgeInput[] =>
  selectionCandidates?.get(graph.slot[field]) ??
  drafts[field].regionEdges ?? [drafts[field].edge];
