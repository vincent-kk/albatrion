import { ARRAY, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import type { OperationScope } from '../../../../../structures/state/types/operationScope';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { readChildren } from '../../../utils/lifetimes/readChildren';
import { readRef } from '../../../utils/lifetimes/readRef';

/**
 * Build the affected owner paths from installed portions, liveness, and changed addresses. A field that begins to show
 * takes over the children of every layout of its address, since one kept from before has not changed itself.
 * @param engineState - The engine with the previous publication and the new refs.
 * @param state - The committed core.
 * @param scope - The new-layout candidates, departures, and relocations.
 * @returns The directly affected children of each affected ancestor.
 */
export function readInactiveWork(engineState: EngineState, state: State, scope: OperationScope): Map<number, Set<number>> {
  const work = new Map<number, Set<number>>();
  for (const id of scope.candidates) {
    markPath(state, id, work);
    const list = findLayoutTwin(state, id, ARRAY);
    if (list >= 0 && state.itemsAt[list] === state.operation) {
      const live = findLiveTwin(state, id);
      const owner = live < 0 ? undefined : engineState.inactive!.owners.get(readRef(engineState, state, live));
      for (const child of owner?.blocks.keys() ?? []) markPath(state, child, work);
    }
    if (state.live[id] && !engineState.readings.get(readRef(engineState, state, id)))
      for (const kind of [OBJECT, ARRAY]) {
        const layout = findLayoutTwin(state, id, kind);
        if (layout < 0) continue;
        for (const child of readChildren(state, layout)) markPath(state, child, work);
      }
  }
  for (const id of state.committedFlips ?? []) markPath(state, id, work);
  for (const id of state.sourceTouched) markPath(state, id, work);
  for (const { ref } of scope.departures) markPath(state, engineState.idOf.get(ref)!, work);
  for (const { ref } of scope.relocations) {
    const owner = engineState.inactive!.owners.get(ref);
    for (const child of owner?.blocks.keys() ?? []) markPath(state, child, work);
  }
  return work;
}

/** Mark an affected child once per containing owner, stopping at an already marked path. */
function markPath(state: State, child: number, work: Map<number, Set<number>>): void {
  for (let parent = state.parent[child]; parent >= 0; child = parent, parent = state.parent[child]) {
    let children = work.get(parent);
    if (!children) work.set(parent, children = new Set());
    const address = state.slot[child];
    if (children.has(address)) return;
    children.add(address);
  }
}
