import type { InstanceMap } from '../../types/occurrenceTable';
import type { ReadDecision } from '../../types/readDecision';

/**
 * Give an answer in a reading of its own, decided once in it.
 * @param instance - The instance that asks.
 * @param question - Its number (`ReadDecision.answers`).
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
  const known = readings?.get(instance)?.get(question);
  if (isAnswer(known)) return known;
  const answer = decide();
  if (readings) {
    const answered = readings.get(instance) ?? new Map<number, unknown>();
    answered.set(question, answer);
    readings.set(instance, answered);
  }
  return answer;
}
