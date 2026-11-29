import { equals } from '@winglet/common-utils/object';

import type { ModelData } from '../../../types/modelData';
import type { LoopCharge } from '../../types/loopCharge';

/** One declaration may be evaluated with changed inputs fifty times per solve. */
const ALLOWED_EVALUATIONS = 50;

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
  inputs: readonly ModelData[],
): boolean => {
  const previous = budget.get(member);
  if (previous && equals(previous.inputs, inputs))
    return previous.count <= ALLOWED_EVALUATIONS;
  const count = (previous?.count ?? 0) + 1;
  budget.set(member, { count, inputs });
  return count <= ALLOWED_EVALUATIONS;
};
