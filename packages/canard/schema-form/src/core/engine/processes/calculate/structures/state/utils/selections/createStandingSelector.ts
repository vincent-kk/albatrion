import type {
  PlacedWays,
  StandingSelector,
} from '../../../graph/types/graphAdmission';
import type { PlacedStanding } from '../../../graph/types/relation';
import { pickWay } from './pickWay';
import { placeStanding } from './placeStanding';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type StandingsByRoot = Map<PlacedStanding | undefined, PlacedStanding>;

/**
 * Create what tells where a declaration stands at a place.
 * @param placed - Its ways and how the declarations around stand.
 * @returns Where none of its ways applies, the last one counts, and nothing asks. The same way below the same standing gives the
 *   same object.
 */
export function createStandingSelector({
  ways,
  order,
  hasSeveralRoots,
}: PlacedWays): StandingSelector {
  const known = ways.map((): StandingsByRoot => new Map());
  return (isOpen, read) => {
    const open = ways.filter((_, index) => isOpen(index));
    const way = pickWay(open, order, read) ?? ways[ways.length - 1];
    const { standing } = way;
    const occurrence = order.read.get(standing.root);
    const above =
      hasSeveralRoots && occurrence !== undefined
        ? read(occurrence)
        : undefined;
    const standings = known[ways.indexOf(way)];
    const placed =
      standings.get(above) ??
      (hasSeveralRoots
        ? placeStanding(standing, order, read)
        : { rank: standing.rank, depths: standing.depths });
    standings.set(above, placed);
    return placed;
  };
}
