import { UNDO } from '../../../constants/journalKinds';
import type { Form } from '../../../../../structures/state/types/form';
import type { SelectedExit } from '../../../../../structures/graph/types/selection';
import { journalCall } from '../../../utils/journal/journalCall';

/**
 * Capture the first exit setting changed in the operation so a departure reads the preceding commit.
 * @param form - The mounted form.
 * @param id - The occurrence whose exit setting may have changed.
 * @param exit - The exit setting before this selection.
 */
export function storeExitBaseline(form: Form, id: number, exit: SelectedExit): void {
  const exits = form.exitAtBase;
  if (!exits || exits.has(id)) return;
  exits.set(id, exit);
  journalCall(form, UNDO, () => exits.delete(id));
}
