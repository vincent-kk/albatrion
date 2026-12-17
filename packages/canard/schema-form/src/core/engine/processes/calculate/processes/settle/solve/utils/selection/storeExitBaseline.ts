import { UNDO } from '../../../constants/journalKinds';
import type { State } from '../../../../../structures/state/types/state';
import type { SelectedExit } from '../../../../../structures/graph/types/selection';
import { journalCall } from '../../../utils/journal/journalCall';

/**
 * Capture the first exit setting changed in the operation so a departure reads the preceding commit.
 * @param state - The mounted state.
 * @param id - The occurrence whose exit setting may have changed.
 * @param exit - The exit setting before this selection.
 */
export function storeExitBaseline(state: State, id: number, exit: SelectedExit): void {
  const exits = state.exitAtBase;
  if (!exits || exits.has(id)) return;
  exits.set(id, exit);
  journalCall(state, UNDO, () => exits.delete(id));
}
