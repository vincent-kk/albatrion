import type { RootSurroundings } from '../../../graph/types/graphAdmission';
import type { PlacedStanding, RootStanding } from '../../../graph/types/relation';
import { extendStanding } from './extendStanding';

/**
 * Create what tells where a declaration at the root of a template stands at a place.
 * @param standing - Where it stands in the enclosing template.
 * @returns A function of where the declarations around stand. It gives the same object while the one it extends stands the same, so
 *   that nothing below is asked again.
 */
export function createStandingSelector(
  standing: RootStanding,
): (surroundings: RootSurroundings) => PlacedStanding {
  // Where the declaration around stands is dropped with the combinations of conditions that led to it.
  const known = new WeakMap<PlacedStanding, PlacedStanding>();
  return (surroundings) => {
    const around = surroundings.get(standing.root)!;
    const held = known.get(around);
    if (held) return held;
    const placed = {
      first: extendStanding(around.first, standing),
      last: extendStanding(around.last, standing),
      isSeveral: around.isSeveral,
    };
    known.set(around, placed);
    return placed;
  };
}
