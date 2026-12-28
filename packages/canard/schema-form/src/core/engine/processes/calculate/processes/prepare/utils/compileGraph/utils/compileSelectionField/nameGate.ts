import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import { CONDITION_ANSWER_KEY } from '../../../../constants/gateCondition';

/**
 * Name a condition by its authored address and kind, or an answer of the place by its question. Every declaration that
 * reads the condition at one host gives the same name, whatever other conditions lead there and whichever polarity it asks.
 * @param gate - The condition.
 */
export const nameGate = ({ condition, schemaPath }: GateInput): string =>
  CONDITION_ANSWER_KEY in condition
    ? '? ' + condition.answer
    : Object.keys(condition)[0] + ' ' + schemaPath;
