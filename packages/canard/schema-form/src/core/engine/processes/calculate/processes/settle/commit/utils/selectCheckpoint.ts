import { ASIDE, SOURCE } from '../../constants/journalKinds';
import type { Form } from '../../../../structures/state/types/form';
import { replayEntry } from '../../utils/journal/replayEntry';
import { rollback } from '../../utils/journal/rollback';

/**
 * Select the one checkpoint of a budget error, for every budget (MODEL 343-347). When the first Solve succeeded, the
 * committed state is that first solved state (the journal replayed back to its end: no default, no injection, memory
 * as of that Solve); when the first Solve failed, the caller's sources S0 + w stay stored and the memory stays M0
 * (every source and key change after the caller's install is undone), and the readings of the last complete sweep
 * stay for publication. The error is reported either way (`form.error`, already set by the caller).
 * @param form - The mounted form in the budget-error state. Sets `form.diagnostic` to `firstFailed` and undoes
 * journal entries through `rollback` or `replayEntry`.
 * @param firstFailed - Whether the first Solve exhausted a loop.
 * @param firstMark - Journal length at the end of the first Solve; used only when that Solve succeeded.
 * @param firstLength - Occurrence count at the end of the first Solve; used only when that Solve succeeded.
 */
export function selectCheckpoint(
  form: Form,
  firstFailed: boolean,
  firstMark: number,
  firstLength: number,
) {
  form.diagnostic = firstFailed;
  if (!firstFailed) return rollback(form, firstMark, firstLength);
  const kinds = form.journalKind;
  const columns = form.journalColumn;
  for (let index = kinds.length - 1; index >= form.installMark; index--) {
    const column = columns[index];
    if (
      kinds[index] === SOURCE ||
      kinds[index] === ASIDE ||
      column === form.stored ||
      column === form.key ||
      column === form.verifiedAt
    )
      replayEntry(form, index);
  }
}
