import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { GATE } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { PlaceAnswer } from '../../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../../structures/graph/types/selection';
import { holdsEnough } from '../../../../../../../structures/state/utils/selections/holdsEnough';
import { standsInRelation } from '../../../../../../../structures/state/utils/selections/standsInRelation';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type { PlaceQuestion } from '../../../../../types/templatePlace';
import { addOccurrence } from '../../addOccurrence';
import { bindPlaceOrder } from '../bindPlaceOrder';
import { listOrderGates } from '../listOrderGates';
import { dropImplied } from './dropImplied';
import { joinLists } from './joinLists';
import { nameLists } from './nameLists';

/**
 * Bind one answer to an occurrence whose decision is true exactly while it is yes: the condition itself where there is only
 * one, else an occurrence that combines them.
 * @param unit - The unit that answers.
 * @param field - The list or the recursive property that uses the template.
 * @param conditionLists - The conditions behind the answer (`PlaceAnswer.conditionLists`).
 * @param question - What is asked beside the lists: how two declarations stand to each other, or whether two lists hold.
 */
export function bindAnswer(
  unit: CompileUnit,
  field: number,
  conditionLists: readonly (readonly GateCoordinate[])[],
  { order: asked, needsTwo }: Pick<PlaceQuestion, 'order' | 'needsTwo'> = {},
): PlaceAnswer {
  if (asked) {
    const { pairs } = bindPlaceOrder(
      unit,
      asked.ways.map(({ standing }) => standing.root),
    );
    const order = { ...asked, pairs };
    const needed = [...conditionLists.flat(), ...listOrderGates(pairs)];
    const occurrence = addAnswer(unit, field, needed, (holds) =>
      standsInRelation(conditionLists, order, holds),
    );
    return { occurrence, conditionLists, order };
  }
  const { graph } = unit;
  const known = (unit.answersByConditions ??= new Map());
  const needed = conditionLists.map((list) => dropImplied(graph, list));
  if (needsTwo) {
    const name = 'two of ' + nameLists(needed);
    const occurrence =
      known.get(name) ??
      addAnswer(unit, field, needed.flat(), (holds) =>
        holdsEnough({ conditionLists: needed, needsTwo }, holds),
      );
    known.set(name, occurrence);
    return { occurrence, conditionLists, needsTwo };
  }
  const lists = joinLists(graph, needed, known);
  const [[only]] = lists;
  if (lists.length === 1 && lists[0].length === 1 && !only.negated)
    return { occurrence: only.occurrence, conditionLists };
  const name = nameLists(lists);
  const occurrence =
    known.get(name) ??
    addAnswer(unit, field, lists.flat(), (holds) =>
      lists.some((list) => list.every(holds)),
    );
  known.set(name, occurrence);
  return { occurrence, conditionLists };
}

/** Add an occurrence that is decided from other decisions alone. */
function addAnswer(
  { graph, holders }: CompileUnit,
  field: number,
  needed: readonly GateCoordinate[],
  decide: (holds: (gate: GateCoordinate) => boolean) => boolean,
): number {
  const occurrence = addOccurrence(
    graph,
    GATE,
    graph.pointer[field],
    $.Root,
    -1,
    0,
  );
  const consumed = [...new Set(needed.map((gate) => gate.occurrence))];
  const places = new Map(
    needed.map((gate) => [gate, consumed.indexOf(gate.occurrence)]),
  );
  graph.owner[occurrence] = field;
  graph.formula[occurrence] = (facts) =>
    decide((gate) => facts[places.get(gate)!] === !gate.negated);
  graph.reads[occurrence] = consumed;
  holders.push(consumed);
  return occurrence;
}
