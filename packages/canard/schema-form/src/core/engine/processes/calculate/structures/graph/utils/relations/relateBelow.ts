import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import { compareAlignedRanks } from '../../../../../../foundations/utils/ranks/compareAlignedRanks';
import type { Standing } from '../../../../../../foundations/utils/ranks/standing';
import type { Relation } from '../../types/relation';

/**
 * Relate two declarations by the ones they extend, and where those stand beside each other by what lies below them.
 * @param above - How the extended declarations stand to each other.
 * @param one - Where the first one stands below the one it extends.
 * @param other - The same of the second one.
 */
export function relateBelow(
  above: Relation,
  one: Standing,
  other: Standing,
): Relation {
  const settingOrder =
    above.settingOrder || Math.sign(compareAlignedRanks(one.rank, other.rank));
  return {
    authoredOrder:
      above.authoredOrder ||
      Math.sign(compareNumberLists(one.rank, other.rank)),
    settingOrder,
    referenceOrder: settingOrder
      ? 0
      : above.referenceOrder ||
        Math.sign(compareNumberLists(other.depths, one.depths)),
  };
}
