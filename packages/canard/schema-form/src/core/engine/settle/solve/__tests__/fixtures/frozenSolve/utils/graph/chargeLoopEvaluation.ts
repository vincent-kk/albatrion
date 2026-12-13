// Frozen from 5d8267fd8 for the independent Solve oracle.
import { sameModelValue } from '../../../../../../utils/readings/sameModelValue';
import type { LoopCharge } from '../../../../../types/loopCharge';
import { LOOP_EVALUATION_LIMIT } from '../../constants/loopEvaluationLimit';

/**
 * Charge the initial or changed input tuple before an equation evaluates.
 * @param budget - Invocation-local counts shared across discovered layouts
 * @param member - Stable authored and bound identity of the equation
 * @param inputs - Current observable inputs to the equation
 * @returns Whether the evaluation may proceed
 */
export const chargeLoopEvaluation = (
  budget: Map<string, LoopCharge>,
  member: string,
  inputs: readonly unknown[],
): boolean => {
  const previous = budget.get(member);
  if (previous && sameModelValue(previous.inputs, inputs))
    return previous.count <= LOOP_EVALUATION_LIMIT;
  const count = (previous?.count ?? 0) + 1;
  budget.set(member, { count, inputs });
  return count <= LOOP_EVALUATION_LIMIT;
};
