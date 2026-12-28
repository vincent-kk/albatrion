import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { PlaceAnswer } from '../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { TemplatePlace } from '../../../../types/templatePlace';
import { bindSelectionGate } from '../compileSelectionField/bindSelectionGate';
import { bindAnswer } from './bindPlaceAnswers/bindAnswer';
import { bindPlaceOrder } from './bindPlaceOrder';

/**
 * Bind what a unit answers to every template it uses.
 * @param unit - The unit, after its own rules are bound; its graph gains the answers by place.
 * @param context - The occurrence of the context in the root unit.
 * @returns The first read a condition cannot make, or undefined.
 */
export function bindPlaceAnswers(
  unit: CompileUnit,
  context: number,
): string | undefined {
  for (const place of unit.places ?? []) {
    const { id, position, questions, sites } = place;
    const answers: PlaceAnswer[] = [];
    for (const question of questions) {
      const lists = bindLists(unit, place, question.conditionLists, context);
      if (typeof lists === 'string') return lists;
      answers.push(bindAnswer(unit, id, lists, question.order));
    }
    if (answers.length) {
      const answersAt = (unit.graph.answersAt ??= new Map());
      const byPosition = answersAt.get(id) ?? [];
      answersAt.set(id, byPosition);
      byPosition[position ?? 0] = answers;
    }
    if (!unit.compilation.admission.hasInjection) continue;
    const conditions = [];
    for (const { ways } of sites) {
      const lists = ways.length > 1 ? ways.map((way) => way.conditions) : [];
      const bound = bindLists(unit, place, lists, context);
      if (typeof bound === 'string') return bound;
      conditions.push(bound);
    }
    const roots = sites.flatMap(({ ways }) => ways.map(({ root }) => root));
    const pairs = bindPlaceOrder(unit, roots)?.pairs ?? [];
    place.chosenWays = { conditions, pairs };
  }
  return undefined;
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
): GateCoordinate[][] | string {
  const bound: GateCoordinate[][] = [];
  for (const list of lists) {
    const coordinates: GateCoordinate[] = [];
    for (const gate of list) {
      const coordinate = bindSelectionGate(
        unit,
        id,
        position === undefined ? gate : raiseHost(gate),
        context,
      );
      if (typeof coordinate === 'string') return coordinate;
      coordinates.push(coordinate);
    }
    bound.push(coordinates);
  }
  return bound;
}

/** Tell the distances of a condition from the list instead of the row. */
const raiseHost = (gate: GateInput): GateInput => ({
  ...gate,
  host: { ...gate.host, climbSteps: gate.host.climbSteps - 1 },
  prerequisites: gate.prerequisites.map(raiseHost),
});
