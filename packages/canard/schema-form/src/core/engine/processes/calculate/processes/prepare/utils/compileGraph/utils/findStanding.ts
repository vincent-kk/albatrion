import type { ContainerKind } from '../../../../../../../structures/blueprint';
import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../structures/contract/types/graphInput';
import type { RootStanding } from '../../../../../structures/graph/types/relation';
import type { StandingUnit } from '../../../types/compileUnit';
import { readStandingBelow } from '../../../../../../../foundations/utils/ranks/readStandingBelow';
import type { Standing } from '../../../../../../../foundations/utils/ranks/standing';
import { findOwner } from '../../../../../structures/graph/utils/ranks/findOwner';
import { findRoot } from './findStanding/findRoot';
import { indexRanks } from './findStanding/indexRanks';
import { listGivingRoots } from './findStanding/listGivingRoots';
import { readGivingRoot } from './findStanding/readGivingRoot';
import { readStanding } from '../../../../../structures/contract/utils/declarations/readStanding';

/** Where a declaration stands in a template. */
export interface DeclarationPlace {
  /** The field that holds the edge; -1 for the root of the template. */
  readonly parent: number;
  /** The edge that brings the declaration. */
  readonly edge: EdgeInput;
  /** The tuple position of the edge, where the parent is a list. */
  readonly position?: number;
  /**
   * Present where what lies below the declarations of the field asks, and not the field itself: the container it comes through.
   */
  readonly container?: ContainerKind;
}

/** The root of a graph with no root declarations. */
const NO_ROOT: Standing = { rank: [], depths: [] };

/**
 * Find where a declaration stands in a unit: which one around it it extends, and where it stands below that one. The
 * blueprint below the root can be shared with other places and then carries their ranks, so its standing is first expressed
 * at the root.
 * @param unit - The unit.
 * @param place - Where the declaration stands.
 * @param contribution - The declaration.
 * @param own - Where one of its ways to the address stands in the ranks of its template. Without it the declaration itself is
 *   looked for, which can be one that several ways bring.
 * @returns Below none (-1) where nothing around it is known to stand at several places.
 */
export function findStanding(
  unit: StandingUnit,
  place: DeclarationPlace,
  contribution: ContributionInput,
  own?: Standing,
): Omit<RootStanding, 'position'> {
  const { standings } = unit;
  const standing = climbToRoot(
    unit,
    place,
    contribution,
    own ?? readStanding(unit.compilation, contribution),
  );
  if (standings.length === 0)
    return { root: -1, ...readStandingBelow(NO_ROOT, standing) };
  unit.rootPrefixes ??= indexRanks(standings, listGivingRoots(unit));
  // A way to the address begins with what lies around the address, and never with another declaration of it.
  const accept = (root: number): boolean =>
    own === undefined ||
    (place.parent < 0
      ? root < unit.headCount
      : standings[root].rank.length < standing.rank.length - 1);
  const root = findRoot(
    unit.rootPrefixes,
    standings,
    standing,
    accept,
    unit.headCount,
  );
  return {
    root: readGivingRoot(unit, place, root),
    ...readStandingBelow(standings[root] ?? NO_ROOT, standing),
  };
}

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
