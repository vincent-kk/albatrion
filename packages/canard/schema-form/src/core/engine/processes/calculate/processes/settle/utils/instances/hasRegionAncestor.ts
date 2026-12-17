import type { State } from '../../../../structures/state/types/state';
import type { Graph } from '../../../../structures/graph/types/graph';

/**
 * Tell whether the same authored region occurs on this occurrence path (MODEL 287).
 * @param state - The bound occurrence tree.
 * @param ancestor - First ancestor to test.
 * @param region - The region whose declaration may already be on the path.
 * @returns Whether an ancestor already binds the same template.
 */
export function hasRegionAncestor(state: State, ancestor: number, region: Graph): boolean {
  for (let at = ancestor; at >= 0; at = state.parent[at])
    if (state.template[at] === region) return true;
  return false;
}
