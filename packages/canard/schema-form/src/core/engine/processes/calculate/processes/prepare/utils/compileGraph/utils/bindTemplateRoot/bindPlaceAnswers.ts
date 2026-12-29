import { storeAtPlace } from '../../../../../../structures/graph/utils/places/storeAtPlace';
import type { PlaceAnswer } from '../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { bindGateWays } from '../compileSelectionField/bindGateWays';
import { bindAnswer } from './bindPlaceAnswers/bindAnswer';
import { createConditionBinder } from './bindPlaceAnswers/createConditionBinder';

/** Conditions of one place by question and list; the number of an earlier question where a list names one. */
type AskedConditions = readonly (readonly (readonly (GateCoordinate | number)[])[])[];

/**
 * Bind what a unit answers to every template it uses, and what its own conditions wait for. The conditions of all places
 * are bound before the first answer, so that a condition knows every way to it.
 * @param unit - The unit, after its own rules are bound; its graph gains the answers by place.
 * @param context - The occurrence of the context in the root unit.
 */
export function bindPlaceAnswers(unit: CompileUnit, context: number): void {
  const { graph, places = [] } = unit;
  const bound = places.map((place): AskedConditions => {
    const bind = createConditionBinder(unit, place, context);
    return place.questions.map(({ conditionLists }) =>
      conditionLists.map((list) =>
        list.map((condition) =>
          'question' in condition ? condition.question : bind(condition),
        ),
      ),
    );
  });
  bindGateWays(unit);
  places.forEach(({ id, position, questions, sites }, index) => {
    const answers: PlaceAnswer[] = [];
    questions.forEach((question, at) => {
      const lists = bound[index][at].map((list) =>
        list.map((condition): GateCoordinate =>
          typeof condition === 'number'
            ? { occurrence: answers[condition].occurrence, negated: false }
            : condition,
        ),
      );
      answers.push(bindAnswer(unit, id, lists, question));
    });
    if (answers.length)
      storeAtPlace((graph.answersAt ??= new Map()), id, position, answers);
    storeAtPlace((graph.placedHeads ??= new Map()), id, position, {
      standings: sites.map(({ standing }) => standing),
    });
  });
}
