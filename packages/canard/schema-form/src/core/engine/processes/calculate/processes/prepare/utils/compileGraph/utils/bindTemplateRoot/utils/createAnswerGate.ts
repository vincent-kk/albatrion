import type { BlueprintGate } from '../../../../../../../../../structures/blueprint';
import { listGates } from '../../../../../../../structures/contract/utils/declarations/listGates';
import { CONDITION_ANSWER_KEY } from '../../../../../constants/gateCondition';
import type { PlaceQuestion } from '../../../../../types/templatePlace';
import { isDecidedByFields } from './isDecidedByFields';

/**
 * Create the one condition that stands for all of those around a template. Its host lies one step above the root, so every
 * declaration below inherits it like any condition around it.
 * @param index - The question it answers.
 * @param questions - The questions of the template.
 */
export function createAnswerGate(
  index: number,
  questions: readonly PlaceQuestion[],
): BlueprintGate {
  const question = questions[index];
  return Object.freeze({
    kind: 'active',
    schemaPath: '#answer/' + index,
    condition: 'answer',
    hostEdges: Object.freeze(['property'] as const),
    answer: Object.freeze({
      index,
      isImplied: question.isImplied === true,
      authoredPaths: listAuthoredPaths(index, questions),
    }),
    ...(!isDecidedByFields(question) && { isFragmentActive: true as const }),
  });
}

/** List the authored conditions behind a question, which tell whether a branch states its own. */
function listAuthoredPaths(
  index: number,
  questions: readonly PlaceQuestion[],
): readonly string[] {
  const reached = new Set([questions[index]]);
  const paths = new Set<string>();
  // The set grows while it is read: a question leads to those it names.
  for (const { conditionLists } of reached)
    for (const condition of conditionLists.flat())
      if ('question' in condition) reached.add(questions[condition.question]);
      else
        for (const { condition: decided, schemaPath } of listGates([condition]))
          for (const path of CONDITION_ANSWER_KEY in decided
            ? decided.authoredPaths
            : [schemaPath])
            paths.add(path);
  return [...paths];
}
