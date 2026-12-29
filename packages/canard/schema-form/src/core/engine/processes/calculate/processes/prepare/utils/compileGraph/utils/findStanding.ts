import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../structures/contract/types/graphInput';
import type { RootStanding } from '../../../../../structures/graph/types/relation';
import type { CompileUnit } from '../../../types/compileUnit';
import { readStandingBelow } from '../../../../../../../foundations/utils/ranks/readStandingBelow';
import type { Standing } from '../../../../../../../foundations/utils/ranks/standing';
import { findOwner } from '../../../../../structures/graph/utils/ranks/findOwner';
import { findRoot } from './findStanding/findRoot';
import { indexRanks } from './findStanding/indexRanks';
import { readStanding } from '../../../../../structures/contract/utils/declarations/readStanding';

/** Where a declaration stands in a template. */
interface DeclarationPlace {
  /** The field that holds the edge; -1 for the root of the template. */
  readonly parent: number;
  /** The edge that brings the declaration. */
  readonly edge: EdgeInput;
  /** The tuple position of the edge, where the parent is a list. */
  readonly position?: number;
}

/** The root of a graph with no root declarations. */
const NO_ROOT: Standing = { rank: [], depths: [] };

/**
 * Find where a declaration stands in a template: the root declaration it comes from, and where it stands below that one. The
 * blueprint below the root can be shared with other places and then carries their ranks, so its standing is first expressed
 * at the root, step by step.
 * @param unit - The template.
 * @param place - Where the declaration stands.
 * @param contribution - The declaration.
 * @returns Below no root declaration (-1) in the graph of the form.
 */
export function findStanding(
  unit: CompileUnit,
  { parent, edge, position = 0 }: DeclarationPlace,
  contribution: ContributionInput,
): Omit<RootStanding, 'position'> {
  const { compilation, graph, rootStandings } = unit;
  let standing = readStanding(compilation, contribution);
  if (!rootStandings)
    return { root: -1, ...readStandingBelow(NO_ROOT, standing) };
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
  unit.rootPrefixes ??= indexRanks(rootStandings);
  const root = findRoot(unit.rootPrefixes, rootStandings, standing);
  return {
    root,
    ...readStandingBelow(rootStandings[root] ?? NO_ROOT, standing),
  };
}

/** Read every edge that brings declarations to a field. */
const readOwners = (
  { drafts, graph, selectionCandidates }: CompileUnit,
  field: number,
): readonly EdgeInput[] =>
  selectionCandidates?.get(graph.slot[field]) ??
  drafts[field].regionEdges ?? [drafts[field].edge];
