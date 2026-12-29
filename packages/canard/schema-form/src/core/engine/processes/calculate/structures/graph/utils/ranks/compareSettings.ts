import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import { compareAlignedRanks } from '../../../../../../foundations/utils/ranks/compareAlignedRanks';
import type { Standing } from '../../../../../../foundations/utils/ranks/standing';

/**
 * Compare which of two declarations gives a setting that takes one value: the one that stands later, with the place of a
 * property among its siblings left out, of two at one rank the one that fewer references lead to, and else the one written
 * later.
 * @returns Positive when the first one does, negative when the second one does, 0 when nothing tells them apart.
 */
export const compareSettings = (one: Standing, other: Standing): number =>
  compareAlignedRanks(one.rank, other.rank) ||
  compareNumberLists(other.depths, one.depths) ||
  compareNumberLists(one.rank, other.rank);
