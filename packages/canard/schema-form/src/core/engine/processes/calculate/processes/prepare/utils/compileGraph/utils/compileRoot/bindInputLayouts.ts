import { ARRAY, OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import { readLayoutCoordinate } from '../../../../../../structures/state/utils/selections/readLayoutCoordinate';

/** Compile each input route's declared key order and reuse it across its twins. */
export function bindInputLayouts(graph: Graph): void {
  const namedRoutes: NonNullable<Graph['copyObject']> = [];
  graph.copyArrayAt = [];
  for (let local = 0; local < graph.count; local++) {
    const named = graph.childByKey[local];
    namedRoutes[local] = named ? { named, order: [...named.keys()] } : undefined;
    graph.copyArrayAt[local] = graph.template[local] ? local : -1;
  }
  for (const local of graph.selections?.keys() ?? []) {
    namedRoutes[local] ??= namedRoutes[readLayoutCoordinate(graph, local, OBJECT)];
    if (graph.copyArrayAt[local] < 0) graph.copyArrayAt[local] = readLayoutCoordinate(graph, local, ARRAY);
  }
  graph.copyObject = namedRoutes;
}
