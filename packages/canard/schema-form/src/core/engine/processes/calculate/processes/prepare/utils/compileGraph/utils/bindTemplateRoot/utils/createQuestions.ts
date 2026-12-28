import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';
import type { GateNumbers } from '../../../../../types/compileUnit';
import type { PlaceQuestion } from '../../../../../types/templatePlace';
import { describeCondition } from './describeCondition';

/** The questions of one template, and the way to add one. */
export interface Questions {
  readonly questions: PlaceQuestion[];
  /**
   * Ask whether every condition of one list holds.
   * @returns The index of the question, shared by equal ones, or -1 where a list is empty and the answer always yes.
   */
  readonly ask: (conditionLists: readonly (readonly GateInput[])[]) => number;
}

/**
 * Collect what a template asks its place, each question once.
 * @param numbers - The conditions the compilation has numbered.
 */
export function createQuestions(numbers: GateNumbers): Questions {
  const questions: PlaceQuestion[] = [];
  const indices = new Map<string, number>();
  const describe = (list: readonly GateInput[]) =>
    list.map((gate) => describeCondition(numbers, gate)).join();
  const ask: Questions['ask'] = (conditionLists) => {
    const lists = new Map(conditionLists.map((list) => [describe(list), list]));
    if (lists.has('')) return -1;
    const text = [...lists.keys()].sort().join(' | ');
    const known = indices.get(text);
    if (known !== undefined) return known;
    indices.set(text, questions.length);
    return questions.push({ conditionLists: [...lists.values()] }) - 1;
  };
  return { questions, ask };
}
