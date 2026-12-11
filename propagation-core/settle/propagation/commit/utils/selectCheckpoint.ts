import { ASIDE, SOURCE } from '../../constants/journalMarkers';
import type { Form } from '../../types/form';
import { rollback } from '../../utils/journal/rollback';
import { undoEntry } from '../../utils/journal/undoEntry';

/**
 * Select the one checkpoint of a budget error, for every budget (MODEL 343-347). When the first Solve succeeded, the
 * committed state is that first solved state (the journal replayed back to its end: no default, no injection, memory
 * as of that Solve); when the first Solve failed, the caller's sources S0 + w stay stored and the memory stays M0
 * (every source and key change after the caller's install is undone), and the readings of the last complete sweep
 * stay for publication. The error is reported either way (`form.error`, already set by the caller).
 * @param form - The mounted form in the budget-error state. Sets `form.diagnostic` to `firstFailed` and undoes
 * journal entries through `rollback` or `undoEntry`.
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
  const j = form.journal;
  for (let i = j.length - 3; i >= form.installMark; i -= 3) {
    if (j[i] === SOURCE || j[i] === ASIDE) (j[i + 1] as () => void)();
    else if (
      j[i] === form.stored ||
      j[i] === form.key ||
      j[i] === form.verifiedAt
    )
      undoEntry(form, j[i] as unknown[], j[i + 1] as number, j[i + 2]);
  }
}
