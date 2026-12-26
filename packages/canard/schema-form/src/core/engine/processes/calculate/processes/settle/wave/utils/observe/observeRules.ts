import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { invokeHandlers } from '../request/invokeHandlers';
import { observeFormula } from './observeFormula';
import { observeHandlers } from './observeHandlers';

/** What the rules of one wave ask for, all read from the form the wave started with. */
export interface WaveRequests {
  /** The value each formula gives its own field. */
  readonly derived: readonly (readonly [id: number, value: unknown])[];
  /** The writes of the handlers, in the order they take effect. */
  readonly injected: readonly InjectionWrite[];
}

/**
 * Compare what every reached rule observes with what it observed last, and run those that see something new. A rule sees
 * the published values of the form as the wave starts, so no rule sees what another one asks for in the same wave.
 * @param state - The state at the start of a wave; stores the new observations, journaled.
 * @returns The requests, possibly none, or undefined when no observation changed.
 */
export function observeRules(state: State): WaveRequests | undefined {
  const derived: [number, unknown][] = [];
  let hasChanged = state.work.hasForgotten;
  state.work.hasForgotten = false;
  const reached = state.work.ruleQueue;
  if (reached.length > 0) {
    state.work.ruleQueue = [];
    state.observation++;
  }
  for (const id of reached)
    if (observeFormula(state, id, derived)) hasChanged = true;
  const { output, firing } = observeHandlers(state);
  if (!hasChanged && firing.length === 0) return undefined;
  return { derived, injected: invokeHandlers(state, output, firing) };
}
