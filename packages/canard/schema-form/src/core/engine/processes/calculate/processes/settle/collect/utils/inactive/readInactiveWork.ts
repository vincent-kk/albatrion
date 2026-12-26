import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import type { OperationScope } from '../../../../../structures/state/types/operationScope';
import { readChildren } from '../../../utils/lifetimes/readChildren';
import { readRef } from '../../../utils/lifetimes/readRef';

/**
 * Build the affected owner paths from installed portions, liveness, and changed addresses.
 * @param engineState - The engine with the previous publication and the new refs.
 * @param state - The committed core.
 * @param scope - The new-layout candidates, departures, and relocations.
 * @returns The directly affected children of each affected ancestor.
 */
export function readInactiveWork(engineState: EngineState, state: State, scope: OperationScope): Map<number, Set<number>> {
  const work = new Map<number, Set<number>>();
  for (const id of scope.candidates) {
    markPath(state, id, work);
    if (state.kind[id] === ARRAY && state.itemsAt[id] === state.operation) {
      const owner = engineState.inactive!.owners.get(readRef(engineState, state, id));
      for (const child of owner?.blocks.keys() ?? []) markPath(state, child, work);
    }
    if (state.live[id] && !engineState.readings.get(readRef(engineState, state, id)))
      for (const child of readChildren(state, id)) markPath(state, child, work);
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
