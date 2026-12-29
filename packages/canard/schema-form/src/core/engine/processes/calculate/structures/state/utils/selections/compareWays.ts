import type { PlaceOrder, RootStanding } from '../../../graph/types/relation';
import { compareSettings } from '../../../graph/utils/relations/compareSettings';
import { type StandingReader, relateStandings } from './relateStandings';

/**
 * Compare which of two declarations comes last where settings replace each other.
 * @param one - Where the first one stands.
 * @param other - Where the second one stands.
 * @param order - How the root declarations they extend stand to each other.
 * @param read - Reads where a root declaration stands at the place.
 * @returns A positive number when the first one comes last.
 */
export const compareWays = (
  one: RootStanding,
  other: RootStanding,
  order: PlaceOrder,
  read: StandingReader,
): number =>
  compareSettings(relateStandings(one, other, order, read)) ||
  one.position - other.position;
