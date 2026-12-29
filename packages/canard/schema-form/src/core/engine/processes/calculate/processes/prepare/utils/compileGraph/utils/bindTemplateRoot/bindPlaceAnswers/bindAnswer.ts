import type { PlaceAnswer } from '../../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../../structures/graph/types/selection';
import { holdsEnough } from '../../../../../../../structures/state/utils/selections/holdsEnough';
import { standsInRelation } from '../../../../../../../structures/state/utils/selections/standsInRelation';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type { PlaceQuestion } from '../../../../../types/templatePlace';
import { addAnswer } from './bindAnswer/addAnswer';
import { bindOrderNeeds } from './bindAnswer/bindOrderNeeds';
import { readNeeds } from './bindAnswer/readNeeds';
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
    // Questions about the same ways need the same decisions.
    const known = (unit.orderNeeds ??= new WeakMap());
    const bound = known.get(conditionLists) ?? bindOrderNeeds(unit, conditionLists, asked);
    known.set(conditionLists, bound);
    const order = { ...asked, pairs: bound.pairs };
    const occurrence = addAnswer(unit, field, bound.needs, (holds) =>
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
      addAnswer(unit, field, readNeeds(needed.flat()), (holds) =>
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
    addAnswer(unit, field, readNeeds(lists.flat()), (holds) =>
      lists.some((list) => list.every(holds)),
    );
  known.set(name, occurrence);
  return { occurrence, conditionLists };
}
