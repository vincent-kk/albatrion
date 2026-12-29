import { compareNumberLists } from '../../../../../../../../../foundations/utils/compute/compareNumberLists';
import { compareAlignedRanks } from '../../../../../../../../../foundations/utils/ranks/compareAlignedRanks';
import { compareMeetings } from '../../../../../../../../../foundations/utils/walks/utils/compareMeetings';
import type { RootWay } from '../../../../../types/templatePlace';

/**
 * How one way to the root of a template stands to another. Each order is negative when it comes before the other one, positive
 * when it comes after, and 0 when the two stand beside each other, as a reference and its target do.
 */
export interface Relation {
  /** In the order the declarations are written. */
  readonly authoredOrder: number;
  /** In the order in which settings replace each other: by rank, with the place of a property among its siblings left out. */
  readonly settingOrder: number;
  /** By the references followed, fewer last. It decides the settings of two beside each other; 0 for all others. */
  readonly referenceOrder: number;
  /** In the order in which two of one rank are met. 0 while only the pieces below can tell. */
  readonly besideOrder: number;
}

/**
 * Tell how two ways to the root of a template stand to each other where the enclosing template was compiled.
 * @param one - The first way.
 * @param other - The second one.
 */
export function relateWays(
  { placed: one }: RootWay,
  { placed: other }: RootWay,
): Relation {
  const authoredOrder = Math.sign(compareNumberLists(one.rank, other.rank));
  const settingOrder = Math.sign(compareAlignedRanks(one.rank, other.rank));
  const last = one.depths.length - 1;
  const isLast = one.depths.every(
    (depth, level) => level === last || depth === other.depths[level],
  );
  return {
    authoredOrder,
    settingOrder,
    referenceOrder: settingOrder
      ? 0
      : Math.sign(compareNumberLists(other.depths, one.depths)),
    besideOrder:
      authoredOrder || isLast
        ? 0
        : Math.sign(
            compareMeetings(
              { node: one, rank: one.rank, hops: one.depths },
              { node: other, rank: other.rank, hops: other.depths },
              false,
            ),
          ),
  };
}
