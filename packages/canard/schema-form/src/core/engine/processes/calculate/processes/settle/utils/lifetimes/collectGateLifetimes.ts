import type { SettledOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { toOccurrenceRef } from './toOccurrenceRef';
import { admitLifetime } from './admitLifetime';
import { recordDeparture } from './collectGateLifetimes/recordDeparture';
import { orderPreviousLayout } from './orderPreviousLayout';
import { readRef } from './readRef';

/**
 * Begin and end the lifetimes of the fields whose liveness the operation changed, wherever they lie.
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
  for (const id of state.flipped) {
    const ref = readRef(engineState, state, id);
    if (state.live[id] === (ref >= 0 && engineState.readings.get(ref) !== undefined)) {
      // A field that left and returned keeps its lifetime, but its declarations may have changed meanwhile.
      if (state.live[id]) changed.add(id);
      continue;
    }
    if (!state.live[id])
      recordDeparture(engineState, state, toOccurrenceRef(ref), ended);
    // A write that installed the field again has begun its lifetime already.
    else if (ref < 0) admitLifetime(engineState, state, id);
    const parent = state.parent[id];
    let places = engineState.childLayouts.get(parent);
    if (!places) engineState.childLayouts.set(parent, (places = new Set()));
    places.add(state.slot[id]);
    if (parent >= 0) changed.add(parent);
    changed.add(id);
  }
  if (ended.size === ordinary.length) return ordinary;
  const places = new Map([...ended.values()].map((entry) => [engineState.idOf.get(entry.ref)!, entry]));
  return orderPreviousLayout(engineState, state, new Set(places.keys())).map((id) => places.get(id)!);
}
