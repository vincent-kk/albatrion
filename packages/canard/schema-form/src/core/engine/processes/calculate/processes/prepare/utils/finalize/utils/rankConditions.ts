import {
  GATE,
  SELECTION,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { LEVEL_SPAN } from '../../../constants/levelSpan';

/**
 * Rank conditions and selections so that each is decided after every condition it depends on: those of an enclosing
 * graph first, then inside one graph by their reads. Other occurrences are not ordered.
 * @param graph - A graph whose reads are compiled; gains `rank`.
 */
export function rankConditions(graph: Graph): void {
  graph.rank = new Array<number>(graph.count).fill(-1);
  let next = graph.level * LEVEL_SPAN;
  const place = (id: number): void => {
    if (id >= graph.count || graph.rank[id] >= 0 || !isCondition(graph, id))
      return;
    for (const read of graph.reads[id]) place(read);
    graph.rank[id] = next++;
  };
  for (let id = 0; id < graph.count; id++) place(id);
}
/** Tell an occurrence the layout step decides. */
function isCondition(graph: Graph, id: number): boolean {
  return graph.kind[id] === GATE || graph.kind[id] === SELECTION;
}
