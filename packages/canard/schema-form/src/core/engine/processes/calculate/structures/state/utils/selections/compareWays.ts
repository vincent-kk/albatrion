import type { OrderPair } from '../../../graph/types/graphAdmission';
import type { RootStanding } from '../../../graph/types/relation';
import type { GateCoordinate } from '../../../graph/types/selection';
import { compareSettings } from '../../../graph/utils/relations/compareSettings';
import { readRelation } from './readRelation';

/**
 * Compare which of two declarations comes last where settings replace each other.
 * @param one - Where the first one stands.
 * @param other - Where the second one stands.
 * @param pairs - The root declarations that do not simply stand in their order.
 * @param holds - Tells whether a condition holds.
 * @returns A positive number when the first one comes last.
 */
export const compareWays = (
  one: RootStanding,
  other: RootStanding,
  pairs: readonly OrderPair[],
  holds: (gate: GateCoordinate) => boolean,
): number =>
  compareSettings(readRelation(one, other, pairs, holds)) ||
  one.position - other.position;
