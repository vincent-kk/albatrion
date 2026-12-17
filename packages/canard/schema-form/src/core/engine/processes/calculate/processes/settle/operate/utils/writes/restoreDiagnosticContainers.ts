import type { State } from '../../../../../structures/state/types/state';
import { markChanged } from '../../../utils/cells/markChanged';

/**
 * Restore working container readings before the next operation after a failed first Solve (MODEL 345).
 * @param state - The state with the preceding operation's separate diagnostic publication.
 */
export function restoreDiagnosticContainers(state: State): void {
  for (const [id, value] of state.diagnosticOutputs ?? []) {
    state.solved[id] = value;
    state.twin[id] = null;
    markChanged(state, id);
  }
  state.diagnosticOutputs = undefined;
}
