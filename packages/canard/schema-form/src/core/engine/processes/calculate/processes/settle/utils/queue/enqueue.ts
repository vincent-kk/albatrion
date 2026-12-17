import type { State } from '../../../../structures/state/types/state';

/**
 * Add an occurrence once per revision to the work list, a binary min-heap keyed by rank.
 * @param state - The state; pushes onto `heap` and stamps `queuedAt` with the current revision.
 * @param occurrence - An occurrence id; one already queued in this revision is skipped.
 */
export function enqueue(state: State, occurrence: number) {
  if (state.queuedAt[occurrence] === state.revision) return;
  state.queuedAt[occurrence] = state.revision;
  state.heap.push(occurrence);
}
