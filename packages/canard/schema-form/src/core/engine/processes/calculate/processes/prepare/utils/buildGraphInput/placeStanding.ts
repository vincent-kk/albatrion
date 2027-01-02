import { rebaseStanding } from '../../../../../../foundations/utils/ranks/rebaseStanding';
import type { Standing } from '../../../../../../foundations/utils/ranks/standing';
import type { EdgeInput } from '../../../../structures/contract/types/graphInput';
import { readPlaceRanks } from './readPlaceRanks';

/**
 * Express where a declaration below an edge stands in the coordinates of the template that holds the edge.
 * @param standing - Where it stands in the template of the edge.
 * @param edge - The edge.
 * @param position - The position in the list; one behind the tuple stands for the repeated item.
 * @returns The same standing where the holding template built this one.
 */
export function placeStanding(
  standing: Standing,
  edge: EdgeInput,
  position: number,
): Standing {
  const bound = readPlaceRanks(edge, position);
  return bound ? rebaseStanding(standing, bound) : standing;
}
