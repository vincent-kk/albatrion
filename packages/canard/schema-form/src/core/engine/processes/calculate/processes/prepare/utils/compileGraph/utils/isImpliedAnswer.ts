import type { GateInput } from '../../../../../structures/contract/types/gateInput';
import { CONDITION_ANSWER_KEY } from '../../../constants/gateCondition';

/**
 * Tell an answer of the place that is yes whenever the field that uses the template shows. A field below shows only while
 * that one does, so such an answer chooses none of its declarations. Every condition below still waits for the answer: one
 * that runs while the field is hidden can throw for values that are not there, and a fragment loses what the object keeps
 * under its names.
 * @param gate - A condition of a declaration.
 */
export const isImpliedAnswer = ({ condition }: GateInput): boolean =>
  CONDITION_ANSWER_KEY in condition && condition.isImplied;
