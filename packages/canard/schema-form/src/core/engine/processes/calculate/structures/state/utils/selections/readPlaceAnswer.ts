import type { GateCoordinate } from '../../../graph/types/selection';
import type { InstanceMap } from '../../types/occurrenceTable';
import type { ReadDecision } from '../../types/readDecision';
import { holdsEnough } from './holdsEnough';
import { standsInRelation } from './standsInRelation';

/**
 * Read what the place of an instance answers when its conditions are read otherwise than they are in effect. The decision
 * that was handed over holds for the one in effect only, so the conditions behind the answer are asked, each answer once in
 * a reading.
 * @param instance - The instance whose place answers.
 * @param question - The index of the question.
 * @param read - The reading; keeps its answers.
 * @param holds - Tells whether a condition of the enclosing instance holds in the reading.
 */
export function readPlaceAnswer(
  instance: InstanceMap,
  question: number,
  { answers: readings }: ReadDecision,
  holds: (gate: GateCoordinate) => boolean,
): boolean {
  const known = readings?.get(instance)?.[question];
  if (known !== undefined) return known;
  const asked = instance.place!.answers[question];
  const answer = asked.order
    ? standsInRelation(asked.conditionLists, asked.order, holds)
    : holdsEnough(asked, holds);
  if (readings) {
    const answered = readings.get(instance) ?? [];
    answered[question] = answer;
    readings.set(instance, answered);
  }
  return answer;
}
