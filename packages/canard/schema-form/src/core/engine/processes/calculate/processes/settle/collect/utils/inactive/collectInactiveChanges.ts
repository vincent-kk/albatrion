import type { OccurrenceRef } from '../../../../../structures/contract/types/calculator';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import type { OperationScope } from '../../../../../structures/state/types/operationScope';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { ENTERING_KIND_ARRIVAL } from '../../../constants/operationScope';
import { orderByLayout } from '../../../utils/lifetimes/orderByLayout';
import { readRef } from '../../../utils/lifetimes/readRef';
import { readInactiveWork } from './readInactiveWork';
import { updateOwnerEntries } from './updateOwnerEntries';

/**
 * Update only the affected owner paths bottom up, using the previous projection for unchanged child blocks. The children
 * of an object or an array belong to the field that shows at its address, whichever type that field has.
 * @param engineState - The mounted contract engine's live owners and preceding entries.
 * @param state - The committed core state.
 * @param scope - Departures, relocations, and reading candidates for this operation.
 * @returns Continuing owners with changed list identity, in current layout order.
 */
export function collectInactiveChanges(engineState: EngineState, state: State, scope: OperationScope): OccurrenceRef[] {
  const inactive = engineState.inactive!;
  const work = readInactiveWork(engineState, state, scope);
  for (const { ref } of scope.departures) inactive.owners.delete(ref);
  const changed = new Set<number>();
  const owners = [...work.keys()].sort((left, right) => state.depth[right] - state.depth[left]);
  for (const layout of owners) {
    const owner = findLiveTwin(state, layout);
    if (owner < 0) continue;
    const ref = readRef(engineState, state, owner);
    const previous = inactive.owners.get(ref);
    const next = updateOwnerEntries(engineState, state, layout, previous, work.get(layout)!);
    if (next) inactive.owners.set(ref, next);
    else inactive.owners.delete(ref);
    if (next?.entries !== previous?.entries && engineState.readings.get(ref)) changed.add(owner);
  }
  const rootRef = engineState.refOf[0];
  if (changed.has(0) || scope.entering === ENTERING_KIND_ARRIVAL ||
      scope.candidates[0] === 0 && !engineState.readings.get(rootRef)) {
    const root = inactive.owners.get(rootRef);
    inactive.entriesByPath = new Map(root?.entries.map((entry) => [entry.path, entry]));
  }
  return orderByLayout(state, [], changed).map((id) => engineState.refOf[id]);
}
