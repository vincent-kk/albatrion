import { ARRAY } from '../../../../constants/occurrenceKinds';
import type { Graph } from '../../../../types/graph';

/**
 * Mark the fields of a graph whose subtree, itself included, holds an array field: the static fact that tells the
 * engine an operation scoped there can begin or end item lifetimes. Fields are occurrences `0..fieldCount-1` in
 * layout preorder, so a child's id is greater than its parent's and one backward pass suffices.
 * @param g - A compiled graph.
 * @param fieldCount - Number of its field occurrences.
 * @returns The mark of each field occurrence.
 */
export function markArraysBelow(g: Graph, fieldCount: number): boolean[] {
  const below = new Array<boolean>(fieldCount).fill(false);
  for (let id = fieldCount - 1; id >= 0; id--) {
    if (g.kind[id] === ARRAY || g.template[id] !== null || g.propertyRegions?.has(id)) below[id] = true;
    if (below[id] && g.parent[id] >= 0) below[g.parent[id]] = true;
  }
  return below;
}
