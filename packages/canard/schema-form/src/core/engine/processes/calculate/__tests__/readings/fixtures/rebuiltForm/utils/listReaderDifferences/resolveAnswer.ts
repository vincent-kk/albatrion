import type { InstanceMap } from '../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../structures/state/types/state';

/**
 * Find the occurrence that decides an answer an instance holds, from the tree and what the place was compiled to answer,
 * without what the engine kept when it installed the instance.
 * @param state - The settled form; read only.
 * @param map - The instance.
 * @param question - The index of the question.
 * @returns The occurrence at the outermost place the answer comes from.
 */
export function resolveAnswer(
  state: State,
  map: InstanceMap,
  question: number,
): number {
  const root = map[0]!;
  const isRow = state.instanceMap[root] === map;
  const holder = isRow ? state.parent[root]! : root;
  const graph = state.template[holder]!;
  const local = state.local[holder]!;
  const position = isRow ? state.items[holder]!.indexOf(root) : 0;
  const answers = graph.answersAt!.get(local)!;
  const { occurrence } =
    answers[Math.min(position, graph.prefix[local]?.length ?? 0)]![question]!;
  const enclosing = state.instanceMap[holder]!;
  const outer = graph.answers?.get(occurrence);
  return outer === undefined
    ? enclosing[occurrence]!
    : resolveAnswer(state, enclosing, outer);
}
