import type { OccurrenceRef } from '../../../../../structures/contract/types/formEngine';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { Form } from '../../../../../structures/state/types/form';
import type { OperationScope } from '../../../../../structures/state/types/operationScope';
import { ENTERING_KIND_ARRIVAL } from '../../../constants/operationScope';
import { orderByLayout } from '../../../utils/lifetimes/orderByLayout';
import { readRef } from '../../../utils/lifetimes/readRef';
import { readInactiveWork } from './readInactiveWork';
import { updateOwnerEntries } from './updateOwnerEntries';

/**
 * Update only the affected owner paths bottom up, using the previous projection for unchanged child blocks.
 * @param state - The mounted contract engine's live owners and preceding entries.
 * @param form - The committed core form.
 * @param scope - Departures, relocations, and reading candidates for this operation.
 * @returns Continuing owners with changed list identity, in current layout order.
 */
export function collectInactiveChanges(state: EngineState, form: Form, scope: OperationScope): OccurrenceRef[] {
  const inactive = state.inactive!;
  const work = readInactiveWork(state, form, scope);
  for (const { ref } of scope.departures) inactive.owners.delete(ref);
  const changed = new Set<number>();
  const owners = [...work.keys()].sort((left, right) => form.depth[right] - form.depth[left]);
  for (const owner of owners) {
    if (!form.live[owner]) continue;
    const ref = readRef(state, form, owner);
    const previous = inactive.owners.get(ref);
    const next = updateOwnerEntries(state, form, owner, previous, work.get(owner)!);
    if (next) inactive.owners.set(ref, next);
    else inactive.owners.delete(ref);
    if (next?.entries !== previous?.entries && state.readings[ref]) changed.add(owner);
  }
  const rootRef = state.refOf[0];
  if (changed.has(0) || scope.entering === ENTERING_KIND_ARRIVAL ||
      scope.candidates[0] === 0 && (!state.readings[rootRef] || !form.live[0])) {
    const root = inactive.owners.get(rootRef);
    inactive.entriesByPath = new Map(root?.entries.map((entry) => [entry.path, entry]));
  }
  return orderByLayout(form, [], changed).map((id) => state.refOf[id]);
}
