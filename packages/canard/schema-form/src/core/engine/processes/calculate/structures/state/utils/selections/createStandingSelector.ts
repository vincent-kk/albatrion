import type {
  PlacedWays,
  StandingSelector,
} from '../../../graph/types/graphAdmission';
import type { PlacedStanding } from '../../../graph/types/relation';
import { pickWay } from './pickWay';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type StandingsByRoot = Map<PlacedStanding | undefined, PlacedStanding>;

/**
 * Create what tells where a declaration stands at a place.
 * @param placed - Its ways and how the declarations around stand.
 * @returns Where none of its ways applies, the last one counts, and nothing asks.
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
    const { root } = way.standing;
    const occurrence = order.read.get(root);
    const above =
      hasSeveralRoots && root >= 0
        ? (occurrence !== undefined && read(occurrence)) || order.compiled[root]
        : undefined;
    const standings = known[ways.indexOf(way)];
    const standing = standings.get(above) ?? {
      ...way.standing,
      group: order.groups[root] ?? -1,
      ...(above && { above }),
    };
    standings.set(above, standing);
    return standing;
  };
}
