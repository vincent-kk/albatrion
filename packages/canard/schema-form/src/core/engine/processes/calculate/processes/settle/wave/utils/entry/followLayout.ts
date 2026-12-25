import type { State } from '../../../../../structures/state/types/state';
import { applyStructure } from '../structure/applyStructure';
import { divideLoaded } from './divideLoaded';
import { divideReceived } from './divideReceived';

/**
 * Let the fields follow the conditions just decided and divide what the input brought by them, before any of it takes a
 * default instead.
 * @param state - The state after a decision; `loaded` keeps what lies in a row that may still show in this step.
 */
export function followLayout(state: State): void {
  applyStructure(state);
  divideReceived(state);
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
