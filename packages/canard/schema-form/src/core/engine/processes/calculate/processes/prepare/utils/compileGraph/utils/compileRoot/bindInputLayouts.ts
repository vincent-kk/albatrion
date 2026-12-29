import { ARRAY, OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import { readLayoutCoordinate } from '../../../../../../structures/state/utils/selections/readLayoutCoordinate';

/**
 * Compile each input route's declared key order and reuse it across its twins. The names below a recursive property are
 * those of its region, whether the property has opened or not.
 */
export function bindInputLayouts(graph: Graph): void {
  const namedRoutes: NonNullable<Graph['copyObject']> = [];
  graph.copyArrayAt = [];
  for (let local = 0; local < graph.count; local++) {
    const region = graph.propertyRegions?.get(local);
    const named = region ? region.childByKey[0] : graph.childByKey[local];
    namedRoutes[local] = named ? { graph: region ?? graph, named, order: [...named.keys()] } : undefined;
    graph.copyArrayAt[local] = graph.template[local] ? local : -1;
  }
  for (const local of graph.selections?.keys() ?? []) {
    namedRoutes[local] ??= namedRoutes[readLayoutCoordinate(graph, local, OBJECT)];
    if (graph.copyArrayAt[local] < 0) graph.copyArrayAt[local] = readLayoutCoordinate(graph, local, ARRAY);
  }
  graph.copyObject = namedRoutes;
}
