import type { Graph } from '../../../../../structures/graph/types/graph';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import { readShownFact } from '../selection/readShownFact';

/**
 * Read the arguments of a condition.
 * @param raws - The arguments that read a target's admitted source instead of its value, if any.
 * @param state - The state after a publication.
 * @param id - The condition's occurrence.
 * @param graph - Its compiled template.
 * @param local - Its coordinate in that template.
 * @returns The arguments in read order, compared with those of its last decision.
 */
export function readConditionFacts(
  raws: ReadonlyMap<number, boolean> | undefined,
  state: FormReading,
  id: number,
  graph: Graph,
  local: number,
): unknown[] {
  const instance = state.instanceMap[id];
  return graph.reads[local].map((read) =>
    readShownFact(state, instance[read], raws?.get(read) === true),
  );
}
