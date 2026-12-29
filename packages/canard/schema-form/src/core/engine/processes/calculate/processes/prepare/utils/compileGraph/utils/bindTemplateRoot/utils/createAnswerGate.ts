import type { BlueprintGate } from '../../../../../../../../../structures/blueprint';
import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';
import {
  CONDITION_ANSWER_KEY,
  CONDITION_WAYS_KEY,
} from '../../../../../constants/gateCondition';
import type { PlaceQuestion } from '../../../../../types/templatePlace';
import { isDecidedByFields } from './isDecidedByFields';

/**
 * Create the one condition that stands for all of those around a template. Its host lies one step above the root, so every
 * declaration below inherits it like any condition around it.
 * @param index - The question it answers.
 * @param question - The question.
 */
export function createAnswerGate(
  index: number,
  question: PlaceQuestion,
): BlueprintGate {
  const conditions = question.conditionLists.flat();
  return Object.freeze({
    kind: 'active',
    schemaPath: '#answer/' + index,
    condition: 'answer',
    hostEdges: Object.freeze(['property'] as const),
    answer: Object.freeze({
      index,
      isImplied: question.isImplied === true,
      authoredPaths: [...new Set(conditions.flatMap(listAuthoredPaths))],
    }),
    ...(!isDecidedByFields(question) && { isFragmentActive: true as const }),
  });
}

/** List the authored conditions behind one, which tell whether a branch states its own. A joined one chooses no branch. */
const listAuthoredPaths = ({
  condition,
  schemaPath,
}: GateInput): readonly string[] =>
  CONDITION_ANSWER_KEY in condition
    ? condition.authoredPaths
    : CONDITION_WAYS_KEY in condition
      ? []
      : [schemaPath];
