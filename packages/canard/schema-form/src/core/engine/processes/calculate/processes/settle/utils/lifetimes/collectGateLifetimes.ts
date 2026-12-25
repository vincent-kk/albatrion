import type { SettledOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { toOccurrenceRef } from './toOccurrenceRef';
import { admitLifetime } from './admitLifetime';
import { recordDeparture } from './collectGateLifetimes/recordDeparture';
import { orderPreviousLayout } from './orderPreviousLayout';
import { readRef } from './readRef';

/**
 * Advance conditional lifetimes from committed flips, even when the target is outside the changing subtree.
 * @param engineState - The earlier refs and readings, updated with new refs and changed parent layouts.
 * @param state - The core state at commit.
 * @param ordinary - Departures already identified by membership edits.
 * @param changed - Fields gaining the new lifetimes and affected live parent readings.
 * @returns All ended lifetimes in the layout they had before the operation.
 */
export function collectGateLifetimes(
  engineState: EngineState,
  state: State,
  ordinary: SettledOutcome['departures'],
  changed: Set<number>,
): SettledOutcome['departures'] {
  const ended = new Map(ordinary.map((entry) => [entry.ref, entry]));
  for (const id of state.committedFlips ?? []) {
    const ref = readRef(engineState, state, id);
    if (state.live[id] === (ref >= 0 && engineState.readings.get(ref) !== undefined)) continue;
    if (state.live[id]) {
      if (ref < 0) admitLifetime(engineState, state, id);
      // The number of a field an input wrote over goes on when the field shows again.
      else engineState.idOf.set(ref, id);
    } else {
      const lifetime = toOccurrenceRef(ref);
      recordDeparture(engineState, state, lifetime, ended);
    }
    const parent = state.parent[id];
    let places = engineState.childLayouts!.get(parent);
    if (!places) engineState.childLayouts!.set(parent, (places = new Set()));
    places.add(state.slot[id]);
    if (parent >= 0) changed.add(parent);
    changed.add(id);
  }
  return ended.size === ordinary.length ? ordinary : orderPreviousLayout(engineState, [...ended.values()], ({ ref }) => ref);
}
