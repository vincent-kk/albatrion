import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { TemplatePlace } from '../../../../types/templatePlace';
import { storeAtPlace } from '../../../../../../structures/graph/utils/places/storeAtPlace';
import { bindGateWays } from '../compileSelectionField/bindGateWays';
import { bindSelectionGate } from '../compileSelectionField/bindSelectionGate';
import { bindAnswer } from './bindPlaceAnswers/bindAnswer';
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
    const asked = bindEach(
      unit,
      place,
      place.questions.map(({ conditionLists }) => conditionLists),
      context,
    );
    const ways = bindEach(
      unit,
      place,
      place.sites.map(({ ways: each }) =>
        each.length > 1 ? each.map(({ conditions }) => conditions) : [],
      ),
      context,
    );
    bound.push({ asked, ways });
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

/** Bind several groups of condition lists of one place. */
function bindEach(
  unit: CompileUnit,
  place: TemplatePlace,
  groups: readonly (readonly (readonly GateInput[])[])[],
  context: number,
): GateCoordinate[][][] {
  return groups.map((lists) => bindLists(unit, place, lists, context));
}

/**
 * Bind lists of conditions around a template in the unit that uses it. A row stands one step below its list, and its
 * conditions tell their distance from the row.
 */
function bindLists(
  unit: CompileUnit,
  { id, position }: TemplatePlace,
  lists: readonly (readonly GateInput[])[],
  context: number,
): GateCoordinate[][] {
  return lists.map((list) =>
    list.map((gate) =>
      bindSelectionGate(
        unit,
        id,
        position === undefined ? gate : raiseHost(gate),
        context,
      ),
    ),
  );
}

/** Tell the distances of a condition from the list instead of the row. */
const raiseHost = (gate: GateInput): GateInput => ({
  ...gate,
  host: { ...gate.host, climbSteps: gate.host.climbSteps - 1 },
  prerequisites: gate.prerequisites.map(raiseHost),
});
