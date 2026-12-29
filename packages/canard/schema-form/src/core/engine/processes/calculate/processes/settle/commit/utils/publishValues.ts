import { isPresentation } from '../../../../structures/graph/utils/isPresentation';
import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Publish the solved value of each listed leaf. A presentation rule keeps its decision and publishes nothing.
 * @param state - The mounted state at commit; journals `published`.
 * @param notify - The occurrences this commit publishes.
 */
export function publishValues(state: State, notify: readonly number[]): void {
  for (const id of notify) {
    if (isPresentation(state.kind[id])) continue;
    journalWrite(state, 'published', id);
    state.published[id] = state.solved[id];
  }
}
