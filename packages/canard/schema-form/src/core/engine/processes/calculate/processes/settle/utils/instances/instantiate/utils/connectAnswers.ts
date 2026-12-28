import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { PlaceAnswer } from '../../../../../../structures/graph/types/graphAdmission';
import type { InstanceMap } from '../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../structures/state/types/state';
import { toggleReader } from '../../../readers/toggleReader';

/**
 * Hand an instance the answers of its place: each occurrence that holds one follows the decision of the place. An answer
 * the place itself was handed is followed to the occurrence that decides it.
 * @param state - The state; the instance is among its occurrences already.
 * @param graph - The template, which holds an answer at least.
 * @param map - The instance; gains its suppliers and its place.
 * @param enclosing - The instance that holds the place.
 * @param answers - What the place answers, by question.
 */
export function connectAnswers(
  state: State,
  graph: Graph,
  map: InstanceMap,
  enclosing: InstanceMap,
  answers: readonly PlaceAnswer[],
): void {
  const questions = graph.answers!;
  const forwarded = (map.forwarded = new Map<number, number>());
  map.place = { enclosing, answers, questions };
  for (const [local, question] of questions) {
    const { occurrence } = answers[question];
    const supplier =
      enclosing.forwarded?.get(occurrence) ?? enclosing[occurrence];
    forwarded.set(local, supplier);
    toggleReader(state, supplier, map[local], true);
  }
}
