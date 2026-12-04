import { readComponentOrder } from './relations/readComponentOrder';
import type { LayoutRelation } from './relations/layoutRelation';

/**
 * Select the dependency-compatible sequence for this layout.
 * @param graph - Installed relation with canonical component orderings
 * @param reverseIndependent - Whether to reverse independent traversals
 * @returns Component entries in execution order
 */
export function orderedLayoutComponents(
  graph: LayoutRelation,
  reverseIndependent: boolean,
): Iterable<readonly number[]> {
  return reverseIndependent ? graph.reverseComponents : readComponentOrder(graph.componentOrder);
}
