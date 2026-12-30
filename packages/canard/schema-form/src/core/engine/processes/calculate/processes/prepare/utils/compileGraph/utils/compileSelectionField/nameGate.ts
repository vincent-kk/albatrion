import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import {
  CONDITION_ANSWER_KEY,
  CONDITION_WAYS_KEY,
} from '../../../../constants/gateCondition';

/**
 * Name a condition by its authored address and kind, an answer of the place by its question, or the joined condition of several
 * ways by these: its address is only that of the declaration they lead to. Every declaration that
 * reads the condition at one host gives the same name, whatever other conditions lead there and whichever polarity it asks.
 * @param gate - The condition.
 */
export const nameGate = ({ condition, schemaPath }: GateInput): string =>
  CONDITION_ANSWER_KEY in condition
    ? '? ' + condition.answer
    : CONDITION_WAYS_KEY in condition
      ? CONDITION_WAYS_KEY + ' ' + condition.ways
      : Object.keys(condition)[0] + ' ' + schemaPath;
