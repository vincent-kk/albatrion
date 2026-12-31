import type { Graph } from '../../../../structures/graph/types/graph';
import type { PlaceAnswer } from '../../../../structures/graph/types/graphAdmission';
import type { InstanceMap } from '../../../../structures/state/types/occurrenceTable';
import { followAnswer } from './followAnswer';

/**
 * Name what decides the conditions around a row or a level of a recursion that is not laid out, as `instantiate` would,
 * without an occurrence of its own.
 * @param graph - The template that would stand there.
 * @param enclosing - The instance that holds the place, or what this function gave for one that is not laid out either.
 * @param answers - What the place answers, by question.
 * @returns An instance with its externals and the answers of its place alone; it has no entry for an occurrence of the
 *   template.
 */
export function bindPlace(
  graph: Graph,
  enclosing: InstanceMap,
  answers: readonly PlaceAnswer[] = [],
): InstanceMap {
  const { count, externals, rootExternals, answerReads } = graph;
  const instance: InstanceMap = [];
  externals.forEach((outer, external) => {
    const question = answerReads?.get(external);
    const supplier =
      question === undefined
        ? (rootExternals?.get(external) ?? enclosing[outer])
        : followAnswer(enclosing, answers[question]);
    if (supplier !== undefined) instance[count + external] = supplier;
  });
  const questions = graph.answers;
  if (questions) {
    instance.place = { enclosingInstance: enclosing, answers, questions };
    instance.forwardedAnswers = new Map(
      [...questions].map(([local, question]) => [
        local,
        followAnswer(enclosing, answers[question]),
      ]),
    );
  }
  return instance;
}
