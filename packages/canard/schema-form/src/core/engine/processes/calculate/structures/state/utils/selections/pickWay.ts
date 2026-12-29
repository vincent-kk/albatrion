import type {
  OrderPair,
  OrderedWay,
} from '../../../graph/types/graphAdmission';
import type { GateCoordinate } from '../../../graph/types/selection';
import { compareWays } from './compareWays';

/**
 * Pick the way at which a declaration stands: the last one, or the first one where the declaration says so.
 * @param ways - Ways of one declaration that apply.
 * @param pairs - The root declarations of the enclosing template that do not simply stand in their order.
 * @param holds - Tells whether a condition holds.
 * @returns Undefined when no way applies.
 */
export const pickWay = <Way extends Omit<OrderedWay, 'isLeft'>>(
  ways: readonly Way[],
  pairs: readonly OrderPair[],
  holds: (gate: GateCoordinate) => boolean,
): Way | undefined =>
  ways.reduce<Way | undefined>((one, other) => {
    if (!one) return other;
    const order = compareWays(one.standing, other.standing, pairs, holds);
    return (one.standsFirst ? order < 0 : order > 0) ? one : other;
  }, undefined);
