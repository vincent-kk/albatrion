import type { Graph } from '../../types/graph';

/**
 * Lists, for every occurrence of a graph, the relation nodes ranked after it because they depend on it: the inverse of
 * the ranking relation, restricted to relation nodes.
 * @param g - A graph whose reads and produced flags are already set.
 * @param deps - Dependencies of an occurrence of `g` (see `collectDependencies`).
 * @param isNode - Whether an occurrence of `g` takes part in the ranking relation.
 * @returns Per occurrence, its dependents in occurrence order (with repeats when a dependency is listed twice).
 */
export function collectRelationReaders(g: Graph, deps: (id: number) => number[], isNode: (r: number) => boolean): number[][] {
  const readersOf = Array.from({ length: g.count }, (): number[] => []);
  for (let id = 0; id < g.count; id++)
    if (isNode(id))
      for (const r of deps(id)) if (isNode(r)) readersOf[r].push(id);
  return readersOf;
}
