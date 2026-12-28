import type { PlaceAnswer } from '../../../graph/types/graphAdmission';
import type { GateCoordinate } from '../../../graph/types/selection';
import { compareWays } from './compareWays';

/**
 * Tell whether the first of two declarations comes last among all ways of both that hold.
 * @param conditionLists - The conditions of each way.
 * @param order - The way of each list, and what the place further out decides about the order.
 * @param holds - Tells whether a condition holds.
 * @returns False also while no way holds.
 */
export function comesLast(
  conditionLists: PlaceAnswer['conditionLists'],
  { ways, pairs }: NonNullable<PlaceAnswer['order']>,
  holds: (gate: GateCoordinate) => boolean,
): boolean {
  const last = ways
    .filter((_, index) => conditionLists[index].every(holds))
    .reduce<
      (typeof ways)[number] | undefined
    >((one, other) => (one && compareWays(one, other, pairs, holds) > 0 ? one : other), undefined);
  return last?.isLeft === true;
}
