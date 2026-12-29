import type { InstanceMap } from '../../types/occurrenceTable';
import type { ReadDecision } from '../../types/readDecision';

/**
 * Give an answer of the place in a reading of its own, decided once in it.
 * @param instance - The instance whose place answers.
 * @param question - The index of the question.
 * @param read - The reading; keeps its answers.
 * @param isAnswer - Tells an answer from its absence.
 * @param decide - Decides the answer.
 */
export function keepAnswer<Answer>(
  instance: InstanceMap,
  question: number,
  { answers: readings }: ReadDecision,
  isAnswer: (value: unknown) => value is Answer,
  decide: () => Answer,
): Answer {
  const known = readings?.get(instance)?.[question];
  if (isAnswer(known)) return known;
  const answer = decide();
  if (readings) {
    const answered = readings.get(instance) ?? [];
    answered[question] = answer;
    readings.set(instance, answered);
  }
  return answer;
}
