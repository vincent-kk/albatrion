import type { PlaceAnswer } from '../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import { holdsEnough } from '../../../../../../structures/state/utils/selections/holdsEnough';
import { standsInRelation } from '../../../../../../structures/state/utils/selections/standsInRelation';
import { listOrderGates } from '../bindTemplateRoot/listOrderGates';
import type { Decision } from './types/rowReader';

/**
 * Bind what a row that is not there answers to the rows of a list in it, from the conditions behind the answer.
 * @param answer - What the place of the list answers.
 * @param decide - Reads a condition of the row.
 */
export function bindAbsentAnswer(
  answer: PlaceAnswer,
  decide: (occurrence: number) => Decision,
): Decision {
  const { conditionLists, order } = answer;
  const gates = [
    ...conditionLists.flat(),
    ...listOrderGates(order?.pairs ?? []),
  ];
  const decisions = new Map(
    gates.map(({ occurrence }) => [occurrence, decide(occurrence)]),
  );
  return (facts) => {
    const holds = ({ occurrence, negated }: GateCoordinate) =>
      decisions.get(occurrence)!(facts) === !negated;
    return order
      ? standsInRelation(conditionLists, order, holds)
      : holdsEnough(answer, holds);
  };
}
