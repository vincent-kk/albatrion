import type { OccurrenceTable } from './occurrenceTable';
import type { SharedState } from './sharedState';
import type { State } from './state';

/** The members of a type that are assigned anew instead of changed in place. */
type AssignedMember<Type> = {
  [Name in keyof Type]-?: (<Probe>() => Probe extends {
    [Key in Name]: Type[Name];
  }
    ? 1
    : 2) extends <Probe>() => Probe extends {
      readonly [Key in Name]: Type[Name];
    }
      ? 1
      : 2
    ? never
    : Name;
}[keyof Type];

/**
 * A form as something reads it: the state itself, or the snapshot, which shares the members of the state that are changed in
 * place. A member the state assigns anew is left out, because the snapshot would keep its former value; the load data and
 * whether there was any are set in both (`setLoadData`, `setGiven`). Liveness and values cannot be written through it, so a rule that is only being read cannot
 * change the form.
 */
export type FormReading = Omit<
  OccurrenceTable & Omit<SharedState, 'snapshot'>,
  AssignedMember<Omit<SharedState, 'snapshot'>> | 'live' | 'solved'
> &
  Pick<State, 'graph' | 'instrument' | 'loadData' | 'hasReceivedData'> & {
  readonly live: readonly boolean[];
  readonly solved: readonly unknown[];
};
