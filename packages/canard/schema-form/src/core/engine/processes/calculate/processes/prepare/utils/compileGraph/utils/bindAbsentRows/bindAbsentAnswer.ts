import type { PlaceAnswer } from '../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import { readOnce } from './readOnce';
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
  const gates = answer.conditionLists.flat();
  const guards = new Map(gates.map((gate) => [gate, readGuard(gate)]));
  return readOnce((facts) =>
    answer.conditionLists.some((list) =>
      list.every((gate) => guards.get(gate)!(facts)),
    ),
  );
}
