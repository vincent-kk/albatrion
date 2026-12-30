import type { BlueprintGate } from '../../../../../../../../../structures/blueprint';
import { listGates } from '../../../../../../../structures/contract/utils/declarations/listGates';
import {
  CONDITION_ANSWER_KEY,
  PLACE_ANSWER,
} from '../../../../../constants/gateCondition';
import type { SharedCondition } from '../../../../../types/templatePlace';
import type { Questions } from './createQuestions';
import { isAssumedAtFirst } from './isAssumedAtFirst';
import { isDecidedByFields } from './isDecidedByFields';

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

/** List the authored conditions behind a question, which tell whether a branch states its own. */
function listAuthoredPaths(
  index: number,
  { questions, shared }: Questions,
): readonly string[] {
  const reached = new Set<Pick<SharedCondition, 'conditionLists'>>([questions[index]]);
  const paths = new Set<string>();
  // The set grows while it is read: a condition over others leads to these.
  for (const { conditionLists } of reached)
    for (const condition of conditionLists.flat())
      if ('shared' in condition) reached.add(shared[condition.shared]);
      else
        for (const { condition: decided, schemaPath } of listGates([condition]))
          for (const path of CONDITION_ANSWER_KEY in decided
            ? decided.authoredPaths
            : [schemaPath])
            paths.add(path);
  return [...paths];
}
