// Frozen from 5d8267fd8 for the independent Solve oracle.
import { sameModelValue } from '../../../../../../../utils/readings/sameModelValue';
import type { DerivedResult } from '../../../../../../types/derivedResult';

/**
 * Check register convergence separately from the diagnostic cause object.
 * @param previous - Previously selected formula result, if evaluated
 * @param result - Most recent evaluation or held reading
 * @returns Whether the register supplies the same key, source and error status
 */
export function sameComputation(
  previous: DerivedResult | undefined,
  result: DerivedResult,
): boolean {
  return (
    previous !== undefined &&
    previous.strategy === result.strategy &&
    previous.isFormula === result.isFormula &&
    previous.isInitialHold === result.isInitialHold &&
    Boolean(previous.evaluation?.error) === Boolean(result.evaluation?.error) &&
    sameModelValue(previous.key, result.key) &&
    sameModelValue(previous.value, result.value)
  );
}
