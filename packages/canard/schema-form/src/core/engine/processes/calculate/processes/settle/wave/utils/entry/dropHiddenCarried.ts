import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { forgetObservation } from '../../../utils/queue/forgetObservation';

/**
 * End the continuation of the fields of a moved row that neither the first layout nor the first layout step shows: they
 * appear anew later, also to their rules. The rows of a list wait for their own step, so for them the first layout tells.
 * @param state - The state after the first layout step; shortens `carried`, which has lost the fields that step showed, and
 *   journals the observations.
 */
export function dropHiddenCarried(state: State): void {
  const { carried } = state.work;
  for (const slot of carried)
    if (findLiveTwin(state.snapshot, slot) < 0) {
      carried.delete(slot);
      forgetObservation(state, slot);
    }
}
