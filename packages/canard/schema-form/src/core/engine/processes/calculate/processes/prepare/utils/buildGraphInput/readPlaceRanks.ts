import {
  BOUND_RANKS,
  type BoundRanks,
} from '../../../../../../foundations/utils/ranks/boundRanks';
import type { EdgeInput } from '../../../../structures/contract/types/graphInput';

/**
 * Read what the ranks of an edge's template become where the holding template binds it.
 * @param edge - The edge. A template that several positions of a list share is one edge, so it does not tell the position.
 * @param position - The position in the list; one behind the tuple stands for the repeated item.
 * @returns Undefined where the holding template built this one, because both then share their coordinates.
 */
export function readPlaceRanks(
  { authored: { entry, host } }: EdgeInput,
  position: number,
): BoundRanks | undefined {
  if (!host) return entry?.[BOUND_RANKS];
  const items = host[BOUND_RANKS];
  return position < (host.prefixItems?.length ?? 0)
    ? items?.prefix?.[position]
    : items?.item;
}
