import { ARRAY } from '../../../../constants/occurrenceKinds';
import type { Form } from '../../../../types/form';
import type { Graph } from '../../../../types/graph';

/**
 * Initialize the allocated coordinates of one region in order.
 * @param form - The working occurrence table.
 * @param T - The region template.
 * @param map - Concrete local and external coordinates.
 * @param first - The first local coordinate allocated by this region.
 * @param up - Parent of the region root.
 * @param depth0 - Absolute depth of the region root.
 * @param reused - Whether the allocation reused a retired range.
 */
export function initializeOccurrences(form: Form, T: Graph, map: number[], first: number, up: number, depth0: number, reused: boolean): void {
  for (let i = first, occurrenceCount = T.count; i < occurrenceCount; i++) {
    const p = T.parent[i];
    const at = map[i];
    form.gen[at] = reused ? form.gen[at] + 1 : 0;
    form.pos[at] = -1;
    form.tmpl[at] = T;
    form.local[at] = i;
    form.inst[at] = map;
    form.rank[at] = T.rank[i];
    form.parent[at] = p >= 0 ? map[p] : i === 0 || T.slot[i] === 0 && form.selectionAt[at] ? up : -1;
    form.depth[at] = depth0 + T.depth[i];
    form.kind[at] = T.kind[i];
    if (form.injections?.writeAncestry && form.kind[at] <= ARRAY) {
      form.injections.births.add(at);
      if (i === 0) form.injections.ancestry.set(at, form.injections.writeAncestry);
    }
    form.slot[at] = map[T.slot[i]];
    form.holder[at] = -1;
    form.holderOp[at] = -1;
    form.markSource(form, at);
    form.stored[at] = undefined;
    form.solved[at] = undefined;
    form.published[at] = undefined;
    form.twin[at] = null;
    form.live[at] = false;
    form.changedAt[at] = 0;
    form.queuedAt[at] = -1;
    form.builtAt[at] = -1;
    form.listedAt[at] = -1;
    form.forcedAt[at] = -1;
    form.appearedAt[at] = -1;
    form.markedAt[at] = -1;
    form.initialHeld[at] = false;
    form.original[at] = undefined;
    form.nodes[at] = undefined;
    form.listeners[at] = undefined;
    form.items[at] = T.kind[i] === ARRAY || T.sourceRoutes?.get(i)?.isMixed ? [] : undefined;
    form.members[at] = 0;
    form.itemsAt[at] = form.operation;
    form.extReaders[at] = undefined;
    form.watch[at] = undefined;
    form.chain[at] = undefined;
    form.rebindLevel[at] = Infinity;
    form.key[at] = undefined;
    form.loopRunAt[at] = -1;
    form.verifiedAt[at] = -1;
    form.seenValue[at] = undefined;
    form.seenLive[at] = false;
    form.touchedAt[at] = -1;
    form.firedCount[at] = 0;
    form.firedOp[at] = -1;
    form.flipOp[at] = -1;
    form.baseFlipAt[at] = -1;
    form.wasLive[at] = false;
    form.inLAt[at] = -1;
    form.extrasSrc[at] = undefined;
    form.extrasList[at] = null;
  }
}
