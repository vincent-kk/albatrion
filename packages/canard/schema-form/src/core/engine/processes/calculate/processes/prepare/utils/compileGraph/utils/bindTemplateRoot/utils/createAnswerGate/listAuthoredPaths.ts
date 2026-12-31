import { listGates } from '../../../../../../../../structures/contract/utils/declarations/listGates';
import { CONDITION_ANSWER_KEY } from '../../../../../../constants/gateCondition';
import type { SharedCondition } from '../../../../../../types/templatePlace';
import type { Questions } from '../createQuestions';

/** List the authored conditions behind a question, which tell whether a branch states its own. */
export function listAuthoredPaths(
  index: number,
  { questions, sharedConditions }: Questions,
): readonly string[] {
  const reached = new Set<Pick<SharedCondition, 'conditionLists'>>([questions[index]]);
  const paths = new Set<string>();
  // The set grows while it is read: a condition over others leads to these.
  for (const { conditionLists } of reached)
    for (const condition of conditionLists.flat())
      if ('sharedIndex' in condition) reached.add(sharedConditions[condition.sharedIndex]);
      else
        for (const { condition: decided, schemaPath } of listGates([condition]))
          for (const path of CONDITION_ANSWER_KEY in decided
            ? decided.authoredPaths
            : [schemaPath])
            paths.add(path);
  return [...paths];
}
