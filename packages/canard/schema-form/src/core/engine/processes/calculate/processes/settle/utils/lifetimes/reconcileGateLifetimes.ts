import type { SettledOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { collectGateLifetimes } from './collectGateLifetimes';

type LifetimeChanges = Pick<SettledOutcome, 'departures' | 'relocations'>;

/**
 * Reconcile membership-driven lifetimes with conditional arrivals and departures at the committed boundary.
 * @param engineState - Earlier readings and the current engine refs.
 * @param state - The committed core state.
 * @param verb - Lifetimes already reported by the input, reused when reconciliation adds no departure.
 * @param departures - Lifetimes ended by the ordinary operation.
 * @param changed - Reading candidates, including changes due to gates.
 * @param before - Operation stamp at entry.
 * @returns The final departures and relocations in outcome form.
 */
export function reconcileGateLifetimes(
  engineState: EngineState, state: State, verb: LifetimeChanges, departures: LifetimeChanges['departures'],
  changed: Set<number>, before: number,
): LifetimeChanges {
  const ended = engineState.childLayouts && state.operation !== before ? collectGateLifetimes(engineState, state, departures, changed) : departures;
  if (ended === verb.departures) return verb;
  const moved = ended === departures ? verb.relocations : verb.relocations.filter(({ ref }) => state.live[engineState.idOf.get(ref)!]);
  return { departures: ended, relocations: moved };
}
