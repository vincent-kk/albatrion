import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import { compareAlignedRanks } from '../../../../../../foundations/utils/ranks/compareAlignedRanks';
import type { Relation, RootStanding } from '../../types/relation';
import { readBesideOrder } from './relateBelow/readBesideOrder';

/** Where a declaration stands below the one it extends, and its position in the list of the template. */
type StandingBelow = Omit<RootStanding, 'root'>;

/**
 * Relate two declarations by the ones they extend, and where those stand beside each other by what lies below them.
 * @param above - How the extended declarations stand to each other.
 * @param one - Where the first one stands below the one it extends.
 * @param other - The same of the second one.
 */
export function relateBelow(
  above: Relation,
  one: StandingBelow,
  other: StandingBelow,
): Relation {
  const settingOrder =
    above.settingOrder || Math.sign(compareAlignedRanks(one.rank, other.rank));
  const authoredOrder =
    above.authoredOrder || Math.sign(compareNumberLists(one.rank, other.rank));
  return {
    authoredOrder,
    settingOrder,
    referenceOrder: settingOrder
      ? 0
      : above.referenceOrder ||
        Math.sign(compareNumberLists(other.depths, one.depths)),
    besideOrder: authoredOrder
      ? 0
      : above.besideOrder || readBesideOrder(above, one, other),
  };
}
