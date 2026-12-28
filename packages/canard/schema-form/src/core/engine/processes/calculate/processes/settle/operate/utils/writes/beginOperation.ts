import { hasHandlers } from '../../../../../structures/graph/utils/hasHandlers';
import type { State } from '../../../../../structures/state/types/state';
import { OccurrenceList } from '../../../utils/lists/OccurrenceList';

/**
 * Begin an operation: count the operation, the revision and the observation, and open the notes of its handlers and other
 * automatic writes. Every input that runs an operation calls it once, before its first install.
 * @param state - The mounted state.
 */
export function beginOperation(state: State): void {
  state.operation++;
  state.revision++;
  state.observation++;
  // A rollback puts sources back without a mark.
  state.containerRevision++;
  const isObserved = hasHandlers(state.graph);
  if (isObserved || state.graph.hasRecursiveLayout) {
    state.injections = {
      regions: undefined,
      unseen: isObserved ? new Map() : undefined,
      trimmedLists: new OccurrenceList(),
      ends: new Map(),
      arrays: new Set(),
      applied: [],
      failures: undefined,
      touchPaths: undefined,
      activeHandler: undefined,
    };
  }
}
