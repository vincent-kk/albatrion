import type { GateInput } from '../../../../../structures/contract/types/gateInput';
import { CONDITION_ANSWER_KEY } from '../../../constants/gateCondition';

/**
 * Tell an answer of the place that is yes whenever the field that uses the template shows. A field below shows only while
 * that one does, so such an answer decides nothing about it. The condition of a fragment still needs the answer: it must have
 * no decision while the field is hidden, or what the object keeps under the names of the fragment is lost.
 * @param gate - A condition of a declaration.
 */
export const isImpliedAnswer = ({ condition }: GateInput): boolean =>
  CONDITION_ANSWER_KEY in condition && condition.isImplied;
