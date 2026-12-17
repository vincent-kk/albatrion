import type { SettledOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';
import { collectGateLifetimes } from './collectGateLifetimes';

type LifetimeChanges = Pick<SettledOutcome, 'departures' | 'relocations'>;

/**
 * Reconcile membership-driven lifetimes with conditional arrivals and departures at the committed boundary.
 * @param state - Earlier readings and the current engine refs.
 * @param form - The committed core form.
 * @param verb - Lifetimes already reported by the input, reused when reconciliation adds no departure.
 * @param departures - Lifetimes ended by the ordinary operation.
 * @param changed - Reading candidates, including changes due to gates.
 * @param before - Operation stamp at entry.
 * @returns The final departures and relocations in outcome form.
 */
export function reconcileGateLifetimes(
  state: EngineState, form: Form, verb: LifetimeChanges, departures: LifetimeChanges['departures'],
  changed: Set<number>, before: number,
): LifetimeChanges {
  const ended = state.childLayouts && form.operation !== before ? collectGateLifetimes(state, form, departures, changed) : departures;
  if (ended === verb.departures) return verb;
  const moved = ended === departures ? verb.relocations : verb.relocations.filter(({ ref }) => form.live[state.idOf[ref]]);
  return { departures: ended, relocations: moved };
}
