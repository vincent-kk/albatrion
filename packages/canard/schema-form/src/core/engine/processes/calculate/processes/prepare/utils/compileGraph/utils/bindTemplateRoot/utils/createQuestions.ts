import type {
  PlaceCondition,
  PlaceQuestion,
} from '../../../../../types/templatePlace';
import { describeCondition } from './describeCondition';

/** The questions of one template, and the way to add one. */
export interface Questions {
  readonly questions: PlaceQuestion[];
  /**
   * Ask whether every condition of one list holds.
   * @returns The index of the question, shared by equal ones, or -1 where the answer is always yes.
   */
  readonly ask: (
    conditionLists: readonly (readonly PlaceCondition[])[],
  ) => number;
}

/**
 * Collect what a template asks its place, each question once.
 * @param implied - The conditions that hold whenever the field that uses the template shows (`listImpliedConditions`).
 */
export function createQuestions(implied: ReadonlySet<string>): Questions {
  const questions: PlaceQuestion[] = [];
  const indices = new Map<string, number>();
  const describe = (list: readonly PlaceCondition[]) =>
    list
      .map((condition) =>
        'question' in condition
          ? '?' + condition.question
          : describeCondition(condition),
      )
      .join();
  const isImplied = (condition: PlaceCondition): boolean =>
    'question' in condition
      ? questions[condition.question].isImplied === true
      : implied.has(describeCondition(condition));
  const ask: Questions['ask'] = (lists) => {
    if (lists.some(({ length }) => length === 0)) return -1;
    const conditionLists = [
      ...new Map(lists.map((list) => [describe(list), list])).values(),
    ];
    const [[only]] = conditionLists;
    // One question that is asked already is no new one.
    if (conditionLists.length === 1 && conditionLists[0].length === 1 && 'question' in only)
      return only.question;
    const text = JSON.stringify(conditionLists.map(describe).sort());
    const known = indices.get(text);
    if (known !== undefined) return known;
    indices.set(text, questions.length);
    return (
      questions.push({
        conditionLists,
        isImplied: conditionLists.some((list) => list.every(isImplied)),
      }) - 1
    );
  };
  return { questions, ask };
}
