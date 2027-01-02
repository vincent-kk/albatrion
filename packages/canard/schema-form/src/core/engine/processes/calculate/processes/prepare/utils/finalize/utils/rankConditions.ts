import {
  GATE,
  SELECTION,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * Place each decision after its prerequisites in this template. Its enclosing instances precede it by depth.
 * @param graph - A graph whose reads are compiled; gains `rank`.
 */
export function rankConditions(graph: Graph): void {
  graph.rank = new Array<number>(graph.count).fill(-1);
  let next = 0;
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
