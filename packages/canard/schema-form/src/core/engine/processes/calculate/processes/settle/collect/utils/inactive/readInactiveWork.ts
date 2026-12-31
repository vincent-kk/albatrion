import { ARRAY, LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { OperationScope } from '../../../../../structures/state/types/operationScope';
import type { State } from '../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { markHidden } from './readInactiveWork/markHidden';
import { markHiddenBelow } from './readInactiveWork/markHiddenBelow';
import { type InactiveWork, markPath } from './readInactiveWork/markPath';

/**
 * List the addresses whose kept values can differ: one that stopped showing, one whose source or declarations changed
 * while it did not show, the hidden children of a field that appears, and what a list or a moved row kept, because the
 * addresses there changed. A hidden field that the input does not reach is none of them, so a write beside it finds no
 * work, and a field that shows is no reason either.
 * @param engineState - The readings before the operation, which tell a new field, and the kept values it left.
 * @param state - The committed core.
 * @param scope - The new-layout candidates and the relocations.
 * @returns The affected children of each container around them; empty when there is no work.
 */
export function readInactiveWork(engineState: EngineState, state: State, scope: OperationScope): InactiveWork {
  const work: InactiveWork = new Map();
  const { live, kind, parent, selectionAt, itemsAt } = state;
  const { readings, refOf } = engineState;
  const { owners } = engineState.inactive;
  const { endedOccurrences } = state.work;
  for (const id of scope.candidates) {
    if (!live[id]) markPath(state, id, work);
    // While nothing is kept, only what this input stored below a hidden field can be, and that is marked below.
    else if (owners.size === 0) continue;
    else if (!readings.has(refOf[id])) {
      // A field that appears takes over what its address kept; the children that stay hidden did not change themselves.
      markPath(state, id, work);
      if (kind[id] !== LEAF || selectionAt[id]) markHiddenBelow(state, id, work);
    } else {
      const owner = owners.get(refOf[id]);
      if (!owner) continue;
      const list = selectionAt[id] ? findLayoutTwin(state, id, ARRAY) : id;
      if (itemsAt[list] === state.operation) for (const child of owner.order) markPath(state, child, work);
    }
  }
  // Below another field that left, the outer one keeps the value. A row that ended keeps none.
  for (const id of state.flippedOccurrences)
    if (!live[id] && !endedOccurrences.has(id) && (live[parent[id]] || selectionAt[parent[id]])) markHidden(state, id, work);
  // The context has a source too, and nothing around it.
  for (const at of state.touchedSlots) if (!live[at] && parent[at] >= 0) markHidden(state, at, work);
  if (owners.size)
    for (const { ref } of scope.relocations)
      for (const child of owners.get(ref)?.order ?? []) markPath(state, child, work);
  return work;
}
