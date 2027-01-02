import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { invokeHandlers } from '../request/invokeHandlers';
import { type FormulaWave, observeFormula } from './observeFormula';
import { observeHandlers } from './observeHandlers';

/** What the rules of one wave ask for, all read from the form the wave started with. */
export interface WaveRequests {
  /** The value each formula gives its own field. */
  readonly derived: readonly (readonly [id: number, value: unknown])[];
  /**
   * The writes of the handlers, in the order they take effect. Each handler observed while its row stood and writes to
   * addresses, so its writes count although the row may have ended since.
   */
  readonly injected: readonly InjectionWrite[];
}

/**
 * Compare what every reached rule observes with what it observed last, and run those that see something new. A rule sees
 * the published values of the form as the wave starts, so no rule sees what another one asks for in the same wave.
 * @param state - The state at the start of a wave; stores the new observations, journaled.
 * @returns The requests, possibly none, or undefined when no observation changed.
 */
export function observeRules(state: State): WaveRequests | undefined {
  const { ruleQueue } = state.work;
  const wave: FormulaWave = { derivedValues: [], hasChanged: false };
  if (ruleQueue.size > 0) {
    state.observation++;
    // An observation writes nothing a formula reads, so none joins the list meanwhile.
    ruleQueue.takeEach(state, observeFormula, wave);
  }
  const { output, firing } = observeHandlers(state);
  if (!wave.hasChanged && firing.length === 0) return undefined;
  return {
    derived: wave.derivedValues,
    injected: invokeHandlers(state, output, firing),
  };
}
