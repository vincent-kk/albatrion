import type { BlueprintGate } from '../../../../../../../../../structures/blueprint';
import { PLACE_ANSWER } from '../../../../../constants/gateCondition';
import type { Questions } from './createQuestions';
import { isAssumedAtFirst } from './isAssumedAtFirst';
import { isDecidedByFields } from './isDecidedByFields';
import { listAuthoredPaths } from './createAnswerGate/listAuthoredPaths';

/**
 * Create the one condition that stands for all of those around a template. Its host lies one step above the root, so every
 * declaration below inherits it like any condition around it.
 * @param index - The question it answers.
 * @param asked - The questions of the template.
 */
export function createAnswerGate(
  index: number,
  asked: Questions,
): BlueprintGate {
  const question = asked.questions[index];
  return Object.freeze({
    kind: 'active',
    schemaPath: '#answer/' + index,
    condition: PLACE_ANSWER,
    hostEdges: Object.freeze(['property'] as const),
    answer: Object.freeze({
      index,
      isImplied: question.isImplied === true,
      authoredPaths: listAuthoredPaths(index, asked),
    }),
    ...(!isDecidedByFields(question) && { isFragmentActive: true as const }),
    ...(isAssumedAtFirst(question) && { isAssumed: true as const }),
  });
}
