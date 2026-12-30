import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';

/**
 * Ask a decision for the polarity a declaration states.
 * @param occurrence - The occurrence that decides the condition.
 * @param condition - The condition as the declaration states it.
 */
export const makeGateCoordinate = (
  occurrence: number,
  { negated, isOfField, isAssumed, isRefused }: GateInput,
): GateCoordinate => ({
  occurrence,
  negated,
  ...(isOfField && { isOfField }),
  ...(isAssumed && { isAssumed }),
  ...(isRefused && { isRefused }),
});
