import { rebaseRank } from '../../../../../../foundations/utils/ranks/rebaseRank';
import type { EdgeInput } from '../../../../structures/contract/types/graphInput';
import { readPlaceRanks } from './readPlaceRanks';

/**
 * Express a rank of an edge's template in the coordinates of the template that holds the edge.
 * @param rank - A rank below the edge.
 * @param edge - The edge.
 * @param position - The position in the list; one behind the tuple stands for the repeated item.
 * @returns The same rank where the holding template built this one.
 */
export function placeRank(
  rank: readonly number[],
  edge: EdgeInput,
  position: number,
): readonly number[] {
  const bound = readPlaceRanks(edge, position);
  return bound ? rebaseRank(rank, bound) : rank;
}
