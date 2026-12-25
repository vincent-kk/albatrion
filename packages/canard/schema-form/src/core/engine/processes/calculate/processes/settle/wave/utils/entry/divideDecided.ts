import type { State } from '../../../../../structures/state/types/state';
import { divideLoaded } from './divideLoaded';

/**
 * Divide what the step brought where the layout is decided. What lies in a row of a list that has just appeared stays:
 * the row is queued and shows with the next step, which divides it.
 * @param state - The state after the layout or the values of a step; `loaded` keeps what waits.
 */
export function divideDecided(state: State): void {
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
