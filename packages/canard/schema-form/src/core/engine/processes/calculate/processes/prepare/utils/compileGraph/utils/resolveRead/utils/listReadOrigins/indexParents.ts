import type { Graph } from '../../../../../../../../structures/graph/types/graph';
import { collectTemplates } from '../../../../../finalize/utils/collectTemplates';
import type { Place } from '../../../../../listPlacesBelow';

/**
 * A row's parent is its list. A property region keeps the parent of the shell it replaces.
 * @param root - The fully connected declaration graph.
 * @returns The possible enclosing places of each child, across every route to its template.
 */
export function indexParents(root: Graph): Map<Graph, Place[]> {
  const parents = new Map<Graph, Place[]>();
  const add = (child: Graph, place: Place) => {
    const list = parents.get(child) ?? [];
    list.push(place);
    parents.set(child, list);
  };
  for (const graph of collectTemplates(root)) {
    graph.template.forEach((row, id) => {
      if (row) add(row, [graph, id]);
    });
    graph.prefix.forEach((rows, id) => {
      for (const row of rows ?? []) add(row, [graph, id]);
    });
    for (const [id, region] of graph.propertyRegions ?? [])
      add(region, [graph, graph.parent[id]]);
  }
  return parents;
}
