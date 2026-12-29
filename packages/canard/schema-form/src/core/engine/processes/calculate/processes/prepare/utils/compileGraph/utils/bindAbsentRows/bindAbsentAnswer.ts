import type { PlaceAnswer } from '../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import { holdsEnough } from '../../../../../../structures/state/utils/selections/holdsEnough';
import { standsInRelation } from '../../../../../../structures/state/utils/selections/standsInRelation';
import { listOrderGates } from '../bindTemplateRoot/listOrderGates';
import type { Decision, Guard } from './types/rowReader';

/**
 * Bind what a row that is not there answers to the rows of a list in it, from the conditions behind the answer.
 * @param answer - What the place of the list answers.
 * @param readGuard - Reads a condition of the row as a declaration needs it.
 */
export function bindAbsentAnswer(
  answer: PlaceAnswer,
  readGuard: (gate: GateCoordinate) => Guard,
): Decision {
  const { conditionLists, order } = answer;
  const gates = [
    ...conditionLists.flat(),
    ...listOrderGates(order?.pairs ?? []),
  ];
  const guards = new Map(gates.map((gate) => [gate, readGuard(gate)]));
  return (facts) => {
    const holds = (gate: GateCoordinate) => guards.get(gate)!(facts);
    return order
      ? standsInRelation(conditionLists, order, holds)
      : holdsEnough(answer, holds);
  };
}
