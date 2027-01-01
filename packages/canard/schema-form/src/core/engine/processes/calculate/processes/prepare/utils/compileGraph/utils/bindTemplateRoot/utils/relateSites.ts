import { compareNumberLists } from '../../../../../../../../../foundations/utils/compute/compareNumberLists';
import { compareAlignedRanks } from '../../../../../../../../../foundations/utils/ranks/compareAlignedRanks';
import { compareMeetings } from '../../../../../../../../../foundations/utils/walks/utils/compareMeetings';
import type { RootSite } from '../../../../../types/templatePlace';

/**
 * How one declaration at the root of a template stands to another. Each order is negative when it comes before the other one, positive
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
 * Tell how two declarations at the root of a template stand to each other where the enclosing template was compiled: by the first
 * way of each in the order they are written, by the last one where settings replace each other.
 * @param one - The first declaration.
 * @param other - The second one.
 */
export function relateSites(
  { compiledStanding: one }: Pick<RootSite, 'compiledStanding'>,
  { compiledStanding: other }: Pick<RootSite, 'compiledStanding'>,
): Relation {
  const authoredOrder = Math.sign(
    compareNumberLists(one.first.rank, other.first.rank),
  );
  const settingOrder = Math.sign(
    compareAlignedRanks(one.last.rank, other.last.rank),
  );
  const { depths } = one.first;
  const last = depths.length - 1;
  const isLast = depths.every(
    (depth, level) => level === last || depth === other.first.depths[level],
  );
  return {
    authoredOrder,
    settingOrder,
    referenceOrder: settingOrder
      ? 0
      : Math.sign(compareNumberLists(other.last.depths, one.last.depths)),
    besideOrder:
      authoredOrder || isLast
        ? 0
        : Math.sign(
            compareMeetings(
              { node: one, rank: one.first.rank, hops: depths },
              { node: other, rank: other.first.rank, hops: other.first.depths },
              false,
            ),
          ),
  };
}
