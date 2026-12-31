import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';
import type {
  PlaceCondition,
  PlaceQuestion,
  SharedCondition,
} from '../../../../../types/templatePlace';
import { describeCondition } from './describeCondition';

/** The questions of one template at one place, and the ways to add to them. */
export interface Questions {
  /** In the order they were first asked, which is their number. */
  readonly questions: PlaceQuestion[];
  /** What the questions name (`TemplatePlace.sharedConditions`). */
  readonly sharedConditions: SharedCondition[];
  /** The conditions that each question about a declaration stands for, as the enclosing unit writes them. */
  readonly gatesByQuestion: Map<number, readonly GateInput[]>;
  /**
   * Ask whether every condition of one list holds.
   * @returns The index of the question, shared by equal ones, or -1 where the answer is always yes.
   */
  readonly ask: (
    conditionLists: readonly (readonly PlaceCondition[])[],
  ) => number;
  /**
   * Decide once whether every condition of one list holds, for the questions that name it.
   * @returns Its index in `sharedConditions`, one for equal ones, or -1 where it always holds.
   */
  readonly share: Questions['ask'];
}

/**
 * Collect what a template asks its place, each question once.
 * @param implied - The conditions that hold whenever the field that uses the template shows (`listImpliedConditions`).
 */
export function createQuestions(implied: ReadonlySet<string>): Questions {
  const questions: PlaceQuestion[] = [];
  const shared: SharedCondition[] = [];
  const describe = (list: readonly PlaceCondition[]) =>
    list
      .map((condition) =>
        'sharedIndex' in condition
          ? '?' + condition.sharedIndex
          : describeCondition(condition),
      )
      .join();
  const isImplied = (condition: PlaceCondition): boolean =>
    'sharedIndex' in condition
      ? shared[condition.sharedIndex].isImplied
      : implied.has(describeCondition(condition));
  /** Add to a list what it does not hold yet. */
  const addTo = (target: PlaceQuestion[]): Questions['ask'] => {
    const indices = new Map<string, number>();
    return (lists) => {
      if (lists.some(({ length }) => length === 0)) return -1;
      const conditionLists = [
        ...new Map(lists.map((list) => [describe(list), list])).values(),
      ];
      const text = JSON.stringify(conditionLists.map(describe).sort());
      const index = indices.get(text) ?? target.length;
      if (index === target.length)
        target.push({
          conditionLists,
          isImplied: conditionLists.some((list) => list.every(isImplied)),
        });
      indices.set(text, index);
      return index;
    };
  };
  return {
    questions,
    sharedConditions: shared,
    gatesByQuestion: new Map(),
    ask: addTo(questions),
    share: addTo(shared),
  };
}
