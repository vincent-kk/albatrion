import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import {
  CONDITION_EXPRESSION_KEY,
  CONDITION_LITERAL_KEY,
  CONDITION_PROPERTY_KEY,
} from '../../../../constants/gateCondition';

/**
 * Compute the boolean decision of a non-validator condition.
 * @param definition - The compiled condition.
 * @param reads - Its arguments in authored order, in an array made for this call.
 * @returns Whether the gate passes before its binding applies polarity.
 */
export function evaluateCondition({ condition }: Pick<GateInput, 'condition'>, reads: unknown[]): boolean {
  if (CONDITION_EXPRESSION_KEY in condition) return Boolean(condition.expression.evaluate(reads));
  if (CONDITION_LITERAL_KEY in condition) return condition.literal;
  if (CONDITION_PROPERTY_KEY in condition) return !condition.unreachable && condition.values.some((value) => isDeepSame(value, reads[0]));
  return false;
}
