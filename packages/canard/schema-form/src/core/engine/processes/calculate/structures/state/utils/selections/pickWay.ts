import type { OrderedWay } from '../../../graph/types/graphAdmission';
import type { PlaceOrder } from '../../../graph/types/relation';
import { compareWays } from './compareWays';
import type { StandingReader } from './relateStandings';

/**
 * Pick the way at which a declaration stands: the last one, or the first one where the declaration says so.
 * @param ways - Ways of one declaration that apply.
 * @param order - How the root declarations of the enclosing template stand to each other.
 * @param read - Reads where one of those stands at the place.
 * @returns Undefined when no way applies.
 */
export const pickWay = <Way extends OrderedWay>(
  ways: readonly Way[],
  order: PlaceOrder,
  read: StandingReader,
): Way | undefined =>
  ways.reduce<Way | undefined>((one, other) => {
    if (!one) return other;
    const compared = compareWays(one.standing, other.standing, order, read);
    return (one.standsFirst ? compared < 0 : compared > 0) ? one : other;
  }, undefined);
