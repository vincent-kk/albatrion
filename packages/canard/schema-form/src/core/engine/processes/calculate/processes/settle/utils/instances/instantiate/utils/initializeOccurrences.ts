import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import type { Graph } from '../../../../../../structures/graph/types/graph';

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
export function initializeOccurrences(state: State, graph: Graph, map: number[], first: number, up: number, depth0: number, reused: boolean): void {
  for (let index = first, occurrenceCount = graph.count; index < occurrenceCount; index++) {
    const parentOccurrence = graph.parent[index];
    const at = map[index];
    state.gen[at] = reused ? state.gen[at] + 1 : 0;
    state.pos[at] = -1;
    state.template[at] = graph;
    state.local[at] = index;
    state.instanceMap[at] = map;
    state.rank[at] = graph.rank[index];
    state.parent[at] = parentOccurrence >= 0 ? map[parentOccurrence] : index === 0 || graph.slot[index] === 0 && state.selectionAt[at] ? up : -1;
    state.depth[at] = depth0 + graph.depth[index];
    state.kind[at] = graph.kind[index];
    if (state.injections?.writeAncestry && state.kind[at] <= ARRAY) {
      state.injections.births.add(at);
      if (index === 0) state.injections.ancestry.set(at, state.injections.writeAncestry);
    }
    state.slot[at] = map[graph.slot[index]];
    state.holder[at] = -1;
    state.holderOp[at] = -1;
    state.markSource(state, at);
    state.stored[at] = undefined;
    state.solved[at] = undefined;
    state.published[at] = undefined;
    state.twin[at] = null;
    state.live[at] = false;
    state.changedAt[at] = 0;
    state.queuedAt[at] = -1;
    state.builtAt[at] = -1;
    state.listedAt[at] = -1;
    state.forcedAt[at] = -1;
    state.appearedAt[at] = -1;
    state.markedAt[at] = -1;
    state.initialHeld[at] = false;
    state.original[at] = undefined;
    state.listeners[at] = undefined;
    state.items[at] = graph.kind[index] === ARRAY || graph.sourceRoutes?.get(index)?.isMixed ? [] : undefined;
    state.members[at] = 0;
    state.itemsAt[at] = state.operation;
    state.extReaders[at] = undefined;
    state.watch[at] = undefined;
    state.chain[at] = undefined;
    state.rebindLevel[at] = Infinity;
    state.key[at] = undefined;
    state.loopRunAt[at] = -1;
    state.verifiedAt[at] = -1;
    state.seenValue[at] = undefined;
    state.seenLive[at] = false;
    state.touchedAt[at] = -1;
    state.firedCount[at] = 0;
    state.firedOp[at] = -1;
    state.flipOp[at] = -1;
    state.baseFlipAt[at] = -1;
    state.wasLive[at] = false;
    state.inLAt[at] = -1;
    state.extrasSrc[at] = undefined;
    state.extrasList[at] = null;
  }
}
