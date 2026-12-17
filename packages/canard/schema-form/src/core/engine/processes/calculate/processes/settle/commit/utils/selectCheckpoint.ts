import { ASIDE, SOURCE } from '../../constants/journalKinds';
import type { State } from '../../../../structures/state/types/state';
import { replayEntry } from '../../utils/journal/replayEntry';
import { rollback } from '../../utils/journal/rollback';

/**
 * Select the one checkpoint of a budget error, for every budget (MODEL 343-347). When the first Solve succeeded, the
 * committed state is that first solved state (the journal replayed back to its end: no default, no injection, memory
 * as of that Solve); when the first Solve failed, the caller's sources S0 + w stay stored and the memory stays M0
 * (every source and key change after the caller's install is undone), and the readings of the last complete sweep
 * stay for publication. The error is reported either way (`state.error`, already set by the caller).
 * @param state - The mounted state in the budget-error state. Sets `state.diagnostic` to `firstFailed` and undoes
 * journal entries through `rollback` or `replayEntry`.
 * @param firstFailed - Whether the first Solve exhausted a loop.
 * @param firstMark - Journal length at the end of the first Solve; used only when that Solve succeeded.
 * @param firstLength - Occurrence count at the end of the first Solve; used only when that Solve succeeded.
 */
export function selectCheckpoint(
  state: State,
  firstFailed: boolean,
  firstMark: number,
  firstLength: number,
) {
  state.diagnostic = firstFailed;
  if (!firstFailed) return rollback(state, firstMark, firstLength);
  const kinds = state.journalKind;
  const columns = state.journalColumn;
  for (let index = kinds.length - 1; index >= state.installMark; index--) {
    const column = columns[index];
    if (
      kinds[index] === SOURCE ||
      kinds[index] === ASIDE ||
      column === state.stored ||
      column === state.key ||
      column === state.verifiedAt
    )
      replayEntry(state, index);
  }
}
