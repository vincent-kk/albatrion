import type { FormReading } from '../../../../../../structures/state/types/formReading';
import type { State } from '../../../../../../structures/state/types/state';

/** A copy of a form that the conditions of the first layout step read while the form itself changes. */
export interface FormCopy {
  readonly view: FormReading;
  /** The liveness `view` shows. */
  readonly live: boolean[];
  /** The values and decisions `view` shows. Conditions read each other, so each new decision is entered here. */
  readonly solved: unknown[];
}

/**
 * Copy what conditions read of a form: liveness, values and sources. A plain copy keeps the shape of the state, so the
 * readers that take both stay fast.
 * @param state - The state; read only.
 * @returns The copy.
 */
export function copyForm(state: State): FormCopy {
  const live = state.live.slice();
  const solved = state.solved.slice();
  const stored = state.stored.slice();
  return { view: { ...state, live, solved, stored }, live, solved };
}
