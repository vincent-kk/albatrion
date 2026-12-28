import type { Graph } from '../../../../../../../structures/graph/types/graph';
import type { ReadCompilation } from '../../../../../types/compileUnit';
import type { Place } from '../../../../listPlacesBelow';
import { indexParents } from './indexParents';

/**
 * Find every possible start of a relative descent through repeated declarations.
 * @param compilation - Rule binding runs after all template edges have been bound.
 * @param host - The first shared parent, or the host if its first climb already leaves the template.
 * @param steps - Edges up to the start of its address. A climb ends at the form root.
 * @returns Distinct coordinates after the climb, independent of which instances exist yet.
 */
export function listReadOrigins(
  compilation: ReadCompilation,
  host: Place,
  steps: number,
): Place[] {
  const { root } = compilation;
  const parents = (compilation.parents ??= indexParents(root.graph));
  let places = [host];
  for (let level = 0; level < steps; level++) {
    const next = new Map<Graph, Set<number>>();
    for (const [graph, id] of places) {
      if (graph.parent[id] >= 0) addPlace(next, graph, graph.parent[id]);
      else if (graph === root.graph) addPlace(next, graph, 0);
      else
        for (const [parent, at] of parents.get(graph)!)
          addPlace(next, parent, at);
    }
    places = [...next].flatMap(([graph, ids]) =>
      [...ids].map((id): Place => [graph, id]),
    );
  }
  return places;
}

/** A declaration reached by several routes contributes its parents only once on the next step. */
function addPlace(
  places: Map<Graph, Set<number>>,
  graph: Graph,
  id: number,
): void {
  const ids = places.get(graph) ?? new Set<number>();
  places.set(graph, ids.add(id));
}
