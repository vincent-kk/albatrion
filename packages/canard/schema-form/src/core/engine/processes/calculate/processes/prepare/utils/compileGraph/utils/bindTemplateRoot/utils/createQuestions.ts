import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';
import { holdsEnough } from '../../../../../../../structures/state/utils/selections/holdsEnough';
import type { PlaceQuestion } from '../../../../../types/templatePlace';
import { describeCondition } from './describeCondition';

/** The questions of one template, and the way to add one. */
export interface Questions {
  readonly questions: PlaceQuestion[];
  /**
   * Ask whether every condition of one list holds.
   * @param needsTwo - Whether two lists have to hold.
   * @returns The index of the question, shared by equal ones, or -1 where the answer is always yes.
   */
  readonly ask: (
    conditionLists: readonly (readonly GateInput[])[],
    needsTwo?: boolean,
  ) => number;
}

/**
 * Collect what a template asks its place, each question once.
 * @param implied - The conditions that hold whenever the field that uses the template shows (`listImpliedConditions`).
 */
export function createQuestions(implied: ReadonlySet<string>): Questions {
  const questions: PlaceQuestion[] = [];
  const indices = new Map<string, number>();
  const describe = (list: readonly GateInput[]) =>
    list.map(describeCondition).join();
  const ask: Questions['ask'] = (conditionLists, needsTwo = false) => {
    const free = conditionLists.findIndex(({ length }) => length === 0);
    if (free >= 0)
      return needsTwo ? ask(conditionLists.filter((_, at) => at !== free)) : -1;
    const names = conditionLists.map(describe);
    // Equal lists are one, unless two have to hold: two ways under the same conditions apply together.
    const asked = {
      conditionLists: conditionLists.filter(
        (_, index) => needsTwo || names.indexOf(names[index]) === index,
      ),
      ...(needsTwo && { needsTwo: true as const }),
    };
    const text = JSON.stringify([
      needsTwo,
      ...asked.conditionLists.map(describe).sort(),
    ]);
    const known = indices.get(text);
    if (known !== undefined) return known;
    indices.set(text, questions.length);
    const isImplied = holdsEnough(asked, (gate) =>
      implied.has(describeCondition(gate)),
    );
    return questions.push({ ...asked, isImplied }) - 1;
  };
  return { questions, ask };
}
