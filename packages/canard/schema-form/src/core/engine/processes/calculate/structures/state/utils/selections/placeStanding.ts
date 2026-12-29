import type { Standing } from '../../../../../../foundations/utils/ranks/standing';
import type {
  PlaceOrder,
  PlacedStanding,
  RootStanding,
} from '../../../graph/types/relation';

/** Reads where a declaration stands at a place, by the occurrence that holds it; undefined while nothing decided it. */
export type StandingReader = (occurrence: number) => PlacedStanding | undefined;

/**
 * Express where a declaration of a template stands at its place: the group of the root declaration it extends, where that one
 * stands in the group, and where the declaration stands below it. Standings of one template compare as one rank and one list of
 * references then, whatever they extend.
 * @param standing - Where the declaration stands in the template.
 * @param order - How the root declarations stand to each other.
 * @param read - Reads where a root declaration stands at the place.
 */
export function placeStanding(
  { root, rank, depths }: RootStanding,
  { groups, compiled, read: occurrences }: PlaceOrder,
  read: StandingReader,
): Standing {
  if (root < 0) return { rank: [0, 0, ...rank], depths: [0, ...depths] };
  const occurrence = occurrences.get(root);
  const around =
    (occurrence !== undefined && read(occurrence)) || compiled[root];
  const last = around.depths.length - 1;
  return {
    // A group is written like a piece, so that no comparison leaves its number out.
    rank: [groups[root] + 1, 0, ...around.rank, ...rank],
    // The first level below the root declaration is the last level of that one.
    depths: [
      0,
      ...around.depths.slice(0, last),
      around.depths[last] + (depths[0] ?? 0),
      ...depths.slice(1),
    ],
  };
}
