import type { StandingSelector } from '../../../graph/types/graphAdmission';
import type {
  PlaceOrder,
  PlacedStanding,
  RootStanding,
} from '../../../graph/types/relation';
import { placeStanding, readAround } from './placeStanding';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type StandingsByAround = Map<PlacedStanding, PlacedStanding>;

/**
 * Create what tells where a declaration at the root of a template stands at a place.
 * @param standing - Where it stands in the enclosing template.
 * @param order - How the declarations around it stand to each other.
 * @returns The same object for the same standing of the declaration around, so that nothing below is asked again.
 */
export function createStandingSelector(
  standing: RootStanding,
  order: PlaceOrder,
): StandingSelector {
  const known: StandingsByAround = new Map();
  const isAlone = standing.root < 0;
  return (read) => {
    const around = isAlone ? undefined : readAround(standing.root, order, read);
    const held = around && known.get(around);
    if (held) return held;
    const placed = {
      first: placeStanding(standing, order, read, 'first'),
      last: placeStanding(standing, order, read, 'last'),
      isSeveral: around?.isSeveral === true,
    };
    if (around) known.set(around, placed);
    return placed;
  };
}
