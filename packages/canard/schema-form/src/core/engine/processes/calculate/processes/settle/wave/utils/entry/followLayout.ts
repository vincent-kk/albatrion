import type { State } from '../../../../../structures/state/types/state';
import { applyStructure } from '../structure/applyStructure';
import { divideLoaded } from './divideLoaded';
import { divideReceived } from './divideReceived';

/**
 * Let the fields follow the conditions just decided and divide what the input brought by them.
 * @param state - The state after a decision; `loaded` keeps what lies in a row that shows only with the next step.
 */
export function followLayout(state: State): void {
  applyStructure(state);
  divideReceived(state);
  if (state.work.loaded.length === 0) return;
  const loaded = state.work.loaded.splice(0);
  const waiting = loaded.filter((id) => liesInWaitingRow(state, id));
  divideLoaded(
    state,
    state,
    loaded.filter((id) => !waiting.includes(id)),
  );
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
