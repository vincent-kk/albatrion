import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { State } from '../../../../../structures/state/types/state';
import { applyStructure } from '../structure/applyStructure';
import { divideLoaded } from './divideLoaded';
import { divideReceived } from './divideReceived';

/**
 * Let the fields follow the conditions just decided and divide what the input brought by them, before any of it takes a
 * default instead.
 * @param state - The state after a decision; `loaded` keeps what lies in a row that may still show in this step.
 * @param form - The form the first step of an input was decided on.
 */
export function followLayout(state: State, form?: FormReading): void {
  applyStructure(state, form);
  divideReceived(state);
  divideDecided(state);
}
/** Divide the values the input brought, except those in a row that may still show in this step. */
function divideDecided(state: State): void {
  if (state.work.loaded.length === 0) return;
  const decided: number[] = [];
  const waiting: number[] = [];
  for (const id of state.work.loaded.splice(0))
    (liesInWaitingRow(state, id) ? waiting : decided).push(id);
  divideLoaded(state, state, decided);
  state.work.loaded.push(...waiting);
}
/** Tell whether the outermost hidden step down to a value is a row of a list that has just appeared. */
function liesInWaitingRow(state: State, id: number): boolean {
  let at = id;
  while (!state.live[at] && state.live[state.parent[at]] === false)
    at = state.parent[at];
  // A list keeps one occurrence for all types of a row.
  return !state.live[at] && state.work.layoutQueue.has(state.slot[at]);
}
