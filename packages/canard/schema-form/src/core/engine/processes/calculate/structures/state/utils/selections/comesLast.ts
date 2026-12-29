import type { PlaceAnswer } from '../../../graph/types/graphAdmission';
import type { GateCoordinate } from '../../../graph/types/selection';
import { compareWays } from './compareWays';
import { pickWay } from './pickWay';

/**
 * Tell whether the first of two declarations comes last, each at the way where it stands.
 * @param conditionLists - The conditions of each way.
 * @param order - The way of each list, and what the place further out decides about the order.
 * @param holds - Tells whether a condition holds.
 * @returns False also while the first one does not apply.
 */
export function comesLast(
  conditionLists: PlaceAnswer['conditionLists'],
  { ways, pairs }: NonNullable<PlaceAnswer['order']>,
  holds: (gate: GateCoordinate) => boolean,
): boolean {
  const open = ways.filter((_, index) => conditionLists[index].every(holds));
  const left = pickWay(
    open.filter(({ isLeft }) => isLeft),
    pairs,
    holds,
  );
  const right = pickWay(
    open.filter(({ isLeft }) => !isLeft),
    pairs,
    holds,
  );
  if (!left || !right) return left !== undefined;
  return compareWays(left, right, pairs, holds) > 0;
}
