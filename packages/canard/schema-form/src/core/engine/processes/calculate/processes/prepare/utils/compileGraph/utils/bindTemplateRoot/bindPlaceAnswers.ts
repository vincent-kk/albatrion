import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { storeAtPlace } from '../../../../../../structures/graph/utils/places/storeAtPlace';
import { bindGateWays } from '../compileSelectionField/bindGateWays';
import { bindAnswer } from './bindPlaceAnswers/bindAnswer';
import { createConditionBinder } from './bindPlaceAnswers/createConditionBinder';
import { listSeveralWays } from './bindPlaceAnswers/listSeveralWays';
import { bindPlaceOrder } from './bindPlaceOrder';

/**
 * Bind what a unit answers to every template it uses, and what its own conditions wait for. The conditions of all places
 * are bound before the first answer, so that a condition knows every way to it.
 * @param unit - The unit, after its own rules are bound; its graph gains the answers by place.
 * @param context - The occurrence of the context in the root unit.
 */
export function bindPlaceAnswers(
  unit: CompileUnit,
  context: number,
): void {
  const { graph, places = [] } = unit;
  const bound: PlaceConditions[] = [];
  for (const place of places) {
    const bind = createConditionBinder(unit, place, context);
    bound.push({
      asked: place.questions.map(({ conditionLists }) => bind(conditionLists)),
      ways: place.sites.map(({ ways: each }) =>
        each.length > 1 ? bind(each.map(({ conditions }) => conditions)) : [],
      ),
    });
  }
  bindGateWays(unit);
  places.forEach((place, index) => {
    const { id, position, questions, sites } = place;
    const { asked, ways: conditions } = bound[index];
    const answers = questions.map((question, at) =>
      bindAnswer(unit, id, asked[at], question),
    );
    if (answers.length)
      storeAtPlace((graph.answersAt ??= new Map()), id, position, answers);
    const roots = sites.flatMap(({ ways }) =>
      ways.map(({ standing }) => standing.root),
    );
    const { pairs } = bindPlaceOrder(unit, roots);
    place.chosenWays = { conditions, pairs };
    const several = listSeveralWays(sites, conditions);
    if (several.length)
      storeAtPlace((graph.severalWays ??= new Map()), id, position, {
        ways: several,
        pairs,
      });
  });
}

/** The conditions of one place, bound in the unit that answers. */
interface PlaceConditions {
  /** By question and list. */
  readonly asked: readonly GateCoordinate[][][];
  /** By root declaration and way; empty for a declaration with one way. */
  readonly ways: readonly GateCoordinate[][][];
}
