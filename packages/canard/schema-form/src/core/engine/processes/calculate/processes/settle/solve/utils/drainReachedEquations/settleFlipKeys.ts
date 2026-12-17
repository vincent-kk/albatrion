import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Apply the completed Solve's lifetimes to persistent evaluation keys.
 * @param state - The state after all reached equations have drained.
 */
export function settleFlipKeys(state: State): void {
  // MODEL 208: keys change only at the end of a Solve.
  const flips = state.solveFlips;
  for (let flipIndex = 0; flipIndex < flips.length; flipIndex++) {
    const id = flips[flipIndex];
    if (state.live[id]) state.inLAt[id] = state.operation;
    else if (state.key[id] !== undefined) {
      journalWrite(state, state.key, id, state.key[id]);
      state.key[id] = undefined;
    }
  }
  flips.length = 0;
}
