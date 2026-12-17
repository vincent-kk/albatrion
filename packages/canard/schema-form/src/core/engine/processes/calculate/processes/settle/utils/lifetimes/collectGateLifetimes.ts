import type { SettledOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';
import { toOccurrenceRef } from './toOccurrenceRef';
import { admitLifetime } from './admitLifetime';
import { recordDeparture } from './collectGateLifetimes/recordDeparture';
import { orderPreviousLayout } from './orderPreviousLayout';
import { readRef } from './readRef';

/**
 * Advance conditional lifetimes from committed flips, even when the target is outside the changing subtree.
 * @param state - The earlier refs and readings, updated with new refs and changed parent layouts.
 * @param form - The core state at commit.
 * @param ordinary - Departures already identified by membership edits.
 * @param changed - Fields gaining the new lifetimes and affected live parent readings.
 * @returns All ended lifetimes in the layout they had before the operation.
 */
export function collectGateLifetimes(
  state: EngineState,
  form: Form,
  ordinary: SettledOutcome['departures'],
  changed: Set<number>,
): SettledOutcome['departures'] {
  const ended = new Map(ordinary.map((entry) => [entry.ref, entry]));
  for (const id of form.committedFlips ?? []) {
    const ref = readRef(state, form, id);
    if (form.live[id] === (ref >= 0 && state.readings[ref] !== undefined)) continue;
    if (form.live[id]) {
      if (ref < 0) admitLifetime(state, form, id);
    } else {
      const lifetime = toOccurrenceRef(ref);
      recordDeparture(state, form, lifetime, ended);
    }
    const parent = form.parent[id];
    let places = state.childLayouts!.get(parent);
    if (!places) state.childLayouts!.set(parent, (places = new Set()));
    places.add(form.slot[id]);
    if (parent >= 0) changed.add(parent);
    changed.add(id);
  }
  return ended.size === ordinary.length ? ordinary : orderPreviousLayout(state, [...ended.values()], ({ ref }) => ref);
}
