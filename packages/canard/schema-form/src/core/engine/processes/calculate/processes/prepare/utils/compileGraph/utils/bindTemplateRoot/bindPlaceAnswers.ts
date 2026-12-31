import { storeAtPlace } from '../../../../../../structures/graph/utils/places/storeAtPlace';
import type { PlaceAnswer } from '../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { PlaceQuestion } from '../../../../types/templatePlace';
import { bindGateWays } from '../compileSelectionField/bindGateWays';
import { bindAnswer } from './bindPlaceAnswers/bindAnswer';
import { createConditionBinder } from './bindPlaceAnswers/createConditionBinder';

/**
 * Bind what a unit answers to every template it uses, and what its own conditions wait for. The conditions of all places
 * are bound before the first answer, so that a condition knows every way to it.
 * @param unit - The unit, after its own rules are bound; its graph gains the answers by place.
 * @param context - The occurrence of the context in the root unit.
 */
export function bindPlaceAnswers(unit: CompileUnit, context: number): void {
  const { graph, places = [] } = unit;
  const binders = places.map((place) => {
    const bind = createConditionBinder(unit, place, context);
    for (const { conditionLists } of [...place.sharedConditions, ...place.questions])
      for (const condition of conditionLists.flat())
        if (!('sharedIndex' in condition)) bind(condition);
    return bind;
  });
  bindGateWays(unit);
  places.forEach((place, index) => {
    const { id, position, questions, sites } = place;
    const shared: PlaceAnswer[] = [];
    const answer = (question: PlaceQuestion): PlaceAnswer =>
      bindAnswer(
        unit,
        id,
        question.conditionLists.map((list) =>
          list.map((condition): GateCoordinate =>
            'sharedIndex' in condition
              ? { occurrence: shared[condition.sharedIndex].occurrence, negated: false }
              : binders[index](condition),
          ),
        ),
        question,
      );
    for (const condition of place.sharedConditions) shared.push(answer(condition));
    const answers = questions.map(answer);
    if (answers.length)
      storeAtPlace((graph.answersAt ??= new Map()), id, position, answers);
    storeAtPlace((graph.placedHeads ??= new Map()), id, position, {
      standings: sites.map(({ standing }) => standing),
    });
  });
}
