import type { State } from './state';

/**
 * A form as something reads it: the state itself, or a copy that shows another layout. Liveness and values cannot be
 * written through it, so a rule that is only being read cannot change the form.
 */
export type FormReading = Omit<State, 'live' | 'solved'> & {
  readonly live: readonly boolean[];
  readonly solved: readonly unknown[];
};
