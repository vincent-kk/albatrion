import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { PlacedUse } from './listTemplateUses';

/**
 * Find the declaration at the root of the innermost template around whose ranks depend on the place.
 * @param uses - The places of every template.
 * @param graph - The graph in which a declaration stands.
 * @param root - Index of the declaration at the root of that graph which it extends; -1 for none.
 * @returns Its index there, or -1 where no such template is around.
 */
export function findPlacedRoot(
  uses: ReadonlyMap<Graph, readonly PlacedUse[]>,
  graph: Graph,
  root: number,
): number {
  let at = root;
  let around = graph;
  while (at >= 0 && !around.isRankedByPlace) {
    // Any other template has one place, and each of its root declarations one way there.
    const [use] = uses.get(around)!;
    at = use.place.sites[at].ways[0].standing.root;
    around = use.graph;
  }
  return at;
}
