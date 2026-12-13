import { isDeepSame } from '../../../../../utils/values/isDeepSame';
import type { GateInput } from '../../../../../../types/engineContract/formInput';

/**
 * Compute the boolean decision of a non-validator condition.
 * @param definition - The compiled condition.
 * @param reads - Its arguments in authored order.
 * @returns Whether the gate passes before its binding applies polarity.
 */
export function evaluateCondition({ condition }: GateInput, reads: readonly unknown[]): boolean {
  if ('expression' in condition) return Boolean(condition.expression.evaluate(reads));
  if ('literal' in condition) return condition.literal;
  if ('property' in condition) return !condition.unreachable && condition.values.some((value) => isDeepSame(value, reads[0]));
  return false;
}
