import type { SelectionContribution } from '../../../../../../structures/graph/types/selection';
import type { RootStanding } from '../../../../../../structures/graph/types/relation';
import { isAlternative } from '../../../../../../structures/contract/utils/declarations/isAlternative';
import { compareSettings } from '../../../../../../structures/graph/utils/ranks/compareSettings';
import { placeStanding } from '../../../../../../structures/state/utils/selections/placeStanding';
import { compareNumberLists } from '../../../../../../../../foundations/utils/compute/compareNumberLists';
import { orderReferenceSettings } from '../../../../../../../../foundations/utils/selection/orderReferenceSettings';
import type { CompileUnit } from '../../../../types/compileUnit';
import { findStanding } from '../findStanding';

/**
 * Tell whether the order of the contributions of an address, how many shapes it has, or which open alternative lies around one
 * follows from the ways that are open: several ways bring one of them, or what lies around them can stand at several places.
 * @param unit - The unit.
 * @param parent - The field that holds the address; -1 for the root.
 * @param contributions - The contributions, in the order they were compiled.
 * @returns False where the order in which they are listed holds at every place.
 */
export function isOrderedByWays(
  unit: CompileUnit,
  parent: number,
  contributions: readonly Pick<SelectionContribution, 'edge' | 'input'>[],
): boolean {
  if (
    contributions.some(
      ({ input: { ways, within } }) =>
        ways.length > 1 || (within !== undefined && within.length > 1),
    )
  )
    return true;
  const { order, standings } = unit;
  if (standings.length === 0) return false;
  const placed = contributions.map(
    ({ edge, input }, position): RootStanding => ({
      ...findStanding(unit, { parent, edge }, input),
      position,
    }),
  );
  const isMovable = (root: number) => root >= 0 && !order.isFixed[root];
  if (
    contributions.some(
      ({ input }, at) =>
        isAlternative(input) &&
        (isMovable(placed[at].root) ||
          order.isCounted[placed[at].root] ||
          order.compiledStandings[placed[at].root]?.isSeveral === true),
    )
  )
    return true;
  const roots = [...new Set(placed.map(({ root }) => root))];
  if (roots.length < 2) return false;
  const isOpen = (root: number, other: number): boolean =>
    root !== other &&
    isMovable(root) &&
    // Two at the root change places only within a group.
    (root >= unit.headCount ||
      other >= unit.headCount ||
      order.groups[other] === order.groups[root]);
  if (roots.some((root) => roots.some((other) => isOpen(root, other)))) return true;
  const fixed = { ...order, read: new Map<number, number>() };
  const place = (standing: RootStanding, end: 'first' | 'last') =>
    placeStanding(standing, fixed, isUnread, end);
  const listed = orderReferenceSettings(
    placed,
    ({ position }) => contributions[position].input.referencePriority,
  );
  return (
    placed.some(
      (standing, index) =>
        index > 0 &&
        compareNumberLists(
          place(placed[index - 1], 'first').rank,
          place(standing, 'first').rank,
        ) > 0,
    ) ||
    listed.some(
      (standing, index) =>
        index > 0 &&
        compareSettings(
          place(listed[index - 1], 'last'),
          place(standing, 'last'),
        ) > 0,
    )
  );
}

/** Reads nothing: the order where the unit was compiled. */
const isUnread = (): undefined => undefined;
