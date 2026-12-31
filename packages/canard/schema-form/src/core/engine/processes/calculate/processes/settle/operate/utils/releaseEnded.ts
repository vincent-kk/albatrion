import type { State } from '../../../../structures/state/types/state';

/**
 * Let go of every value the ended rows had. Their numbers wait for the next rows, which can be long in coming or never
 * come. The operation has closed, so nothing puts a value back, and its outcome has told the originals or never will.
 * @param state - The state after the outcome was collected or failed; clears the columns that hold a value of the form or
 *   a copy.
 */
export function releaseEnded(state: State): void {
  const { snapshot } = state;
  for (const id of state.work.endedOccurrences) {
    state.stored[id] = snapshot.stored[id] = undefined;
    state.solved[id] = snapshot.solved[id] = undefined;
    state.ownRows[id] = snapshot.ownRows[id] = undefined;
    state.published[id] = undefined;
    state.original[id] = undefined;
    state.extrasSrc[id] = undefined;
    state.extrasList[id] = null;
    state.unplaced[id] = undefined;
    state.items[id] = undefined;
    state.key[id] = state.injectKey[id] = undefined;
    state.twin[id] = state.solvedTwin[id] = null;
    state.twinEnd[id] = undefined;
  }
}
