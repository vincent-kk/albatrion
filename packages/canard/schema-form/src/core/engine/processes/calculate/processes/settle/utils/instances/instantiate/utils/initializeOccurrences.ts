import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { State } from '../../../../../../structures/state/types/state';
import { noteStaleOccurrence } from '../../../snapshot/noteStaleOccurrence';

/**
 * Initialize the allocated coordinates of one region in order.
 * @param state - The working occurrence table.
 * @param graph - The region template.
 * @param map - Concrete local and external coordinates.
 * @param first - The first local coordinate allocated by this region.
 * @param up - Parent of the region root.
 * @param depth0 - Absolute depth of the region root.
 * @param reused - Whether the allocation reused a retired range.
 */
export function initializeOccurrences(
  state: State,
  graph: Graph,
  map: number[],
  first: number,
  up: number,
  depth0: number,
  reused: boolean,
): void {
  // Every decision comes after those of a shallower instance. An occurrence that decides nothing has no rank.
  const firstRank = depth0 * state.graph.stride;
  for (
    let index = first, occurrenceCount = graph.count;
    index < occurrenceCount;
    index++
  ) {
    const parentOccurrence = graph.parent[index];
    const at = map[index];
    noteStaleOccurrence(state, at, 'every');
    state.gen[at] = reused ? state.gen[at] + 1 : 0;
    state.pos[at] = -1;
    state.template[at] = graph;
    state.local[at] = index;
    state.instanceMap[at] = map;
    state.contentTemplate[at] = graph;
    state.contentLocal[at] = state.local[at];
    state.contentMap[at] = map;
    state.rank[at] = graph.rank[index] < 0 ? -1 : firstRank + graph.rank[index];
    state.parent[at] =
      parentOccurrence >= 0
        ? map[parentOccurrence]
        : index === 0 || (graph.slot[index] === 0 && state.selectionAt[at])
          ? up
          : -1;
    state.depth[at] = depth0 + graph.depth[index];
    state.kind[at] = graph.kind[index];
    state.slot[at] = map[graph.slot[index]];
    state.markSource(state, at);
    state.stored[at] = undefined;
    state.solved[at] = undefined;
    state.published[at] = undefined;
    state.twin[at] = null;
    state.twinEnd[at] = undefined;
    state.solvedTwin[at] = null;
    state.live[at] = false;
    state.queuedAt[at] = -1;
    state.builtAt[at] = -1;
    state.listedAt[at] = -1;
    state.markedAt[at] = -1;
    state.original[at] = undefined;
    state.items[at] =
      graph.kind[index] === ARRAY || graph.sourceRoutes?.get(index)?.isMixed
        ? []
        : undefined;
    state.members[at] = 0;
    state.itemsAt[at] = state.operation;
    state.extReaders[at] = undefined;
    state.cellReaders[at] = undefined;
    state.watch[at] = undefined;
    state.chain[at] = undefined;
    state.key[at] = undefined;
    state.injectKey[at] = undefined;
    state.heldAt[at] = -1;
    state.baseFlipAt[at] = -1;
    state.extrasSrc[at] = undefined;
    state.unplaced[at] = undefined;
    state.ownRows[at] = undefined;
    state.extrasList[at] = null;
    state.savedAt[at] = -1;
    state.containersAt[at] = -1;
    state.savedColumns[at] = 0;
  }
}
