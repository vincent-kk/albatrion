import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * Lists, for every occurrence of a graph, the relation nodes ranked after it because they depend on it: the inverse of
 * the ranking relation, restricted to relation nodes.
 * @param graph - A graph whose reads and produced flags are already set.
 * @param deps - Dependencies of an occurrence of `graph` (see `collectDependencies`).
 * @param isNode - Whether an occurrence of `graph` takes part in the ranking relation.
 * @returns Per occurrence, its dependents in occurrence order (with repeats when a dependency is listed twice).
 */
export function collectRelationReaders(graph: Graph, deps: (id: number) => number[], isNode: (occurrence: number) => boolean): number[][] {
  const readersOf = Array.from({ length: graph.count }, (): number[] => []);
  for (let id = 0; id < graph.count; id++)
    if (isNode(id))
      for (const dependency of deps(id)) if (isNode(dependency)) readersOf[dependency].push(id);
  return readersOf;
}
