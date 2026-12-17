import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { readOutput } from '../../../../../structures/state/utils/readings/readOutput';

/**
 * Drop uncommitted reaction writes and update observed reads from a restored checkpoint.
 * @param state - The state after checkpoint selection.
 * @param observations - Handler coordinates observed before the failed reactions, if any.
 */
export function restoreInjectionObservations(state: State, observations?: readonly number[]): void {
  if (state.injections) state.injections.applied.length = 0;
  if (observations) {
    for (const id of observations) {
      state.seenLive[id] = state.live[id];
      state.seenValue[id] = state.kind[state.parent[id]] === ARRAY ? state.placeChild[id](state, id) : readOutput(state, id);
    }
  }
}
