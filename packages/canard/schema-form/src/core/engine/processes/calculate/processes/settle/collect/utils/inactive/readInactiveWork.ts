import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { Form } from '../../../../../structures/state/types/form';
import type { OperationScope } from '../../../../../structures/state/types/operationScope';
import { readChildren } from '../../../utils/lifetimes/readChildren';
import { readRef } from '../../../utils/lifetimes/readRef';

/**
 * Build the affected owner paths from installed portions, liveness, and changed addresses.
 * @param state - The engine with the previous publication and the new refs.
 * @param form - The committed core.
 * @param scope - The new-layout candidates, departures, and relocations.
 * @returns The directly affected children of each affected ancestor.
 */
export function readInactiveWork(state: EngineState, form: Form, scope: OperationScope): Map<number, Set<number>> {
  const work = new Map<number, Set<number>>();
  for (const id of scope.candidates) {
    markPath(form, id, work);
    if (form.kind[id] === ARRAY && form.itemsAt[id] === form.operation) {
      const owner = state.inactive!.owners.get(readRef(state, form, id));
      for (const child of owner?.blocks.keys() ?? []) markPath(form, child, work);
    }
    if (form.live[id] && !state.readings[readRef(state, form, id)])
      for (const child of readChildren(form, id)) markPath(form, child, work);
  }
  for (const id of form.committedFlips ?? []) markPath(form, id, work);
  for (const id of form.sourceTouched) markPath(form, id, work);
  for (const { ref } of scope.departures) markPath(form, state.idOf[ref], work);
  for (const { ref } of scope.relocations) {
    const owner = state.inactive!.owners.get(ref);
    for (const child of owner?.blocks.keys() ?? []) markPath(form, child, work);
  }
  return work;
}

/** Mark an affected child once per containing owner, stopping at an already marked path. */
function markPath(form: Form, child: number, work: Map<number, Set<number>>): void {
  for (let parent = form.parent[child]; parent >= 0; child = parent, parent = form.parent[child]) {
    let children = work.get(parent);
    if (!children) work.set(parent, children = new Set());
    const address = form.slot[child];
    if (children.has(address)) return;
    children.add(address);
  }
}
