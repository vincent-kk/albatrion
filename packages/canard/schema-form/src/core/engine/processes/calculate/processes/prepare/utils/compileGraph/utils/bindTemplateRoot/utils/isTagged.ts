import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';
import {
  CONDITION_ANSWER_KEY,
  CONDITION_PROPERTY_KEY,
} from '../../../../../constants/gateCondition';

/** Tell a condition that chooses a branch by a tag, also when a place answered it further out. */
export const isTagged = ({ condition }: GateInput): boolean =>
  CONDITION_PROPERTY_KEY in condition ||
  (CONDITION_ANSWER_KEY in condition && condition.isTagged);
