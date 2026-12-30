import type { RootSurroundings } from '../../../graph/types/graphAdmission';
import type { PlacedStanding, RootStanding } from '../../../graph/types/relation';
import { extendStanding } from './extendStanding';

/**
 * Create what tells where a declaration at the root of a template stands at a place.
 * @param standing - Where it stands in the enclosing template.
 * @returns A function of where the declarations around stand. It gives the same object for the same ones, so that nothing below is
 *   asked again.
 */
export function createStandingSelector(
  standing: RootStanding,
): (surroundings: RootSurroundings) => PlacedStanding {
  // Where the declarations around stand is dropped with the combination of conditions that led to it.
  const known = new WeakMap<RootSurroundings, PlacedStanding>();
  return (surroundings) => {
    const held = known.get(surroundings);
    if (held) return held;
    const around = surroundings.get(standing.root)!;
    const placed = {
      first: extendStanding(around.first, standing),
      last: extendStanding(around.last, standing),
      isSeveral: around.isSeveral,
    };
    known.set(surroundings, placed);
    return placed;
  };
}
