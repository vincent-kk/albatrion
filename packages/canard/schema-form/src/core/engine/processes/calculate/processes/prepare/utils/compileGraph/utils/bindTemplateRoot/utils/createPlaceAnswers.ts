import type {
  GateInput,
  PlaceAnswers,
} from '../../../../../../../structures/contract/types/graphInput';
import type { PlaceCondition } from '../../../../../types/templatePlace';
import { isJoinedGate } from '../../compileSelectionField/isJoinedGate';
import { createAnswerGate } from './createAnswerGate';
import type { Questions } from './createQuestions';
import { isAssumedAtFirst } from './isAssumedAtFirst';
import { isDecidedByFields } from './isDecidedByFields';
import { isOutside } from './isOutside';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type ConditionsByWays = Map<object, PlaceCondition | undefined>;

/**
 * Create what a template asks its place for the conditions of its root declarations. A condition around the template gives way to
 * an answer of the place, and so does one of the property itself below a recursive property, which stays with its place. Several
 * ways whose conditions all lie around the template are one condition of the place, which its questions name.
 * @param asked - What the template asks its place; gains the questions.
 * @param isRegion - Whether the template begins below a recursive property.
 */
export function createPlaceAnswers(
  asked: Questions,
  isRegion: boolean,
): PlaceAnswers {
  const { questions, sharedConditions, ask, share } = asked;
  const outside: ConditionsByWays = new Map();
  /** Read a condition as one the place decides alone, undefined when it reads the row. */
  const readOutside = (gate: GateInput): PlaceCondition | undefined => {
    if (isOutside(gate)) return gate;
    if (!isJoinedGate(gate)) return undefined;
    const { lists } = gate.condition;
    if (outside.has(lists)) return outside.get(lists);
    const read = lists.map(readOutsideList);
    const isAround = read.every((list) => list !== undefined);
    const index = isAround ? share(read) : -1;
    const condition: PlaceCondition | undefined =
      index < 0
        ? undefined
        : {
            sharedIndex: index,
            isOfField: isDecidedByFields(sharedConditions[index]),
            ...(isAssumedAtFirst(sharedConditions[index]) && { isAssumed: true }),
          };
    outside.set(lists, condition);
    return condition;
  };
  const readOutsideList = (
    list: readonly GateInput[],
  ): readonly PlaceCondition[] | undefined => {
    const read = list.map(readOutside);
    return read.every((each) => each !== undefined) ? read : undefined;
  };
  return {
    isAround: (gate) => readOutside(gate) !== undefined,
    ask: (around) => {
      const conditions = readOutsideList(around);
      const index = conditions ? ask([conditions]) : -1;
      if (index < 0) return [];
      asked.gatesByQuestion.set(index, around);
      return [createAnswerGate(index, asked)];
    },
    ...(isRegion && {
      askOwn: (gate) => {
        const index = ask([[gate]]);
        return { index, isImplied: questions[index].isImplied === true };
      },
    }),
  };
}
