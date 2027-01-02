import { hasHandlers } from '../../../../../structures/graph/utils/hasHandlers';
import type { State } from '../../../../../structures/state/types/state';
import { OccurrenceList } from '../../../utils/lists/OccurrenceList';

/**
 * Begin an operation: count the operation, the revision and the observation, and open the notes of the handlers in a form
 * that declares one. Every input that runs an operation calls it once, before its first install.
 * @param state - The mounted state.
 */
export function beginOperation(state: State): void {
  state.operation++;
  state.revision++;
  state.observation++;
  // A rollback puts sources back without a mark.
  state.containerRevision++;
  const { inputs } = state.graph;
  if (inputs) inputs.count++;
  if (hasHandlers(state.graph))
    state.injections = {
      unseenChanges: new Map(),
      trimmedLists: new OccurrenceList(),
      ends: new Map(),
      appliedWrites: [],
      failures: undefined,
      touchPaths: undefined,
      activeHandler: undefined,
    };
}
