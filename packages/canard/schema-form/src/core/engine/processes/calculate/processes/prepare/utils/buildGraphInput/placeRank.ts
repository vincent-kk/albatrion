import { BOUND_RANKS } from '../../../../../../foundations/utils/ranks/boundRanks';
import { rebaseRank } from '../../../../../../foundations/utils/ranks/rebaseRank';
import type { EdgeInput } from '../../../../structures/contract/types/graphInput';

/**
 * Express a rank of an edge's template in the coordinates of the template that holds the edge.
 * @param rank - A rank below the edge.
 * @param edge - The edge. A template that several positions of a list share is one edge, so it does not tell the position.
 * @param position - The position in the list; one behind the tuple stands for the repeated item.
 * @returns The same rank where the holding template built this one, because both then share their coordinates.
 */
export function placeRank(
  rank: readonly number[],
  { authored: { entry, host } }: EdgeInput,
  position: number,
): readonly number[] {
  const items = host?.[BOUND_RANKS];
  const bound = !host
    ? entry?.[BOUND_RANKS]
    : position < (host.prefixItems?.length ?? 0)
      ? items?.prefix?.[position]
      : items?.item;
  return bound ? rebaseRank(rank, bound) : rank;
}
