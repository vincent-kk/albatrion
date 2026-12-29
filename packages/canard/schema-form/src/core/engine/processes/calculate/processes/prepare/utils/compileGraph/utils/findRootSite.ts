import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { findOwner } from '../../../../../structures/graph/utils/ranks/findOwner';
import { findRoot } from './findRootSite/findRoot';
import { indexRanks } from './findRootSite/indexRanks';
import { readStanding } from './readStanding';

/** Where a declaration stands in a template. */
interface DeclarationPlace {
  /** The field that holds the edge; -1 for the root of the template. */
  readonly parent: number;
  /** The edge that brings the declaration. */
  readonly edge: EdgeInput;
  /** The tuple position of the edge, where the parent is a list. */
  readonly position?: number;
}

/**
 * Find the root declaration of a template from which a declaration inside it comes. The blueprint below the root can be
 * shared with other places and then carries their ranks, so its standing is first expressed at the root, step by step.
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
  const { compilation, graph, orderQuestions } = unit;
  if (!orderQuestions?.length) return -1;
  let standing = readStanding(compilation, contribution);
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
  const standings = unit.rootStandings!;
  unit.rootPrefixes ??= indexRanks(standings);
  return findRoot(unit.rootPrefixes, standings, standing);
}

/** Read every edge that brings declarations to a field. */
const readOwners = (
  { drafts, graph, selectionCandidates }: CompileUnit,
  field: number,
): readonly EdgeInput[] =>
  selectionCandidates?.get(graph.slot[field]) ??
  drafts[field].regionEdges ?? [drafts[field].edge];
