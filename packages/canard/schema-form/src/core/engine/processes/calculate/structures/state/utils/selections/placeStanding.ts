import type { Standing } from '../../../../../../foundations/utils/ranks/standing';
import type {
  PlaceOrder,
  PlacedStanding,
  RootStanding,
} from '../../../graph/types/relation';
import { extendStanding } from './extendStanding';

/** Reads where a declaration stands at a place, by the occurrence that holds it; undefined while nothing decided it. */
export type StandingReader = (occurrence: number) => PlacedStanding | undefined;

/**
 * Express where a declaration of a template stands at its place: where the declaration around it stands there, and where it
 * stands below that one. Standings of one template compare as one rank and one list of references then, whatever they extend.
 * @param standing - Where the declaration stands in the template.
 * @param order - How the declarations around stand to each other.
 * @param read - Reads where one of them stands at the place.
 * @param end - Which open way of the declaration around counts: the first one for what is read as it is written, the last one for
 *   settings.
 */
export function placeStanding(
  standing: RootStanding,
  order: PlaceOrder,
  read: StandingReader,
  end: 'first' | 'last',
): Standing {
  if (standing.root < 0) return extendStanding(OUTERMOST, standing);
  const { root } = standing;
  const around = (
    order.counted?.has(root) ? order.compiled[root] : readAround(root, order, read)
  )[end];
  const placed = extendStanding(around, standing);
  const group = order.groups[root];
  return group < 0
    ? placed
    : // A group is written like a piece, so that no comparison leaves its number out.
      { rank: [group + 1, 0, ...placed.rank], depths: [0, ...placed.depths] };
}

/** Where what extends no declaration begins: before every group. */
const OUTERMOST: Standing = { rank: [0, 0], depths: [0, 0] };

/** Read where a declaration around stands: at the place where conditions can change it, else where the template was compiled. */
export function readAround(
  root: number,
  { compiled, read: occurrences }: PlaceOrder,
  read: StandingReader,
): PlacedStanding {
  const occurrence = occurrences.get(root);
  return (occurrence !== undefined && read(occurrence)) || compiled[root];
}
