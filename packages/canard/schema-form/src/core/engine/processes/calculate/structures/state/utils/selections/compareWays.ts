import type { PlaceOrder, RootStanding } from '../../../graph/types/relation';
import { compareSettings } from '../../../graph/utils/ranks/compareSettings';
import { type StandingReader, placeStanding } from './placeStanding';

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
  compareSettings(
    placeStanding(one, order, read),
    placeStanding(other, order, read),
  ) || one.position - other.position;
