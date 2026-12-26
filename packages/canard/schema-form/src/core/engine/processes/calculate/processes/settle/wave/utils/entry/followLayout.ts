import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { State } from '../../../../../structures/state/types/state';
import { applyLayout } from '../structure/applyLayout';
import { storeSelections } from '../structure/storeSelections';
import { divideLeaving } from './divideLeaving';
import { divideLoaded } from './divideLoaded';
import { takeMatching } from './divideLoaded/takeMatching';
import { divideReceived } from './divideReceived';
import { readDecided } from './readDecided';

/**
 * Let the fields follow the conditions just decided and divide what the input brought by them, before any of it takes a
 * default instead.
 * @param state - The state after a decision; `loaded` keeps what lies in a row that may still show in this step.
 * @param form - The form the step was decided on, when it is not the state.
 */
export function followLayout(state: State, form: FormReading = state): void {
  const layout = storeSelections(state, form);
  divideLeaving(state);
  applyLayout(state, layout);
  divideReceived(state);
  divideDecided(state);
}
/** Divide the values the input brought, except those in a row that may still show in this step. */
function divideDecided(state: State): void {
  const decided = takeMatching(
    state.work.loaded,
    (id) => !liesInWaitingRow(state, id),
  );
  divideLoaded(state, state, decided, readDecided(state));
}
/** Tell whether the outermost hidden step down to a value is a row of a list that has just appeared. */
function liesInWaitingRow(state: State, id: number): boolean {
  let at = id;
  while (!state.live[at] && state.live[state.parent[at]] === false)
    at = state.parent[at];
  // A list keeps one occurrence for all types of a row.
  return !state.live[at] && state.work.layoutQueue.has(state.slot[at]);
}
