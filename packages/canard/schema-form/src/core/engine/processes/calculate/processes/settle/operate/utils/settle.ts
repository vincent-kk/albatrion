import type { State } from '../../../../structures/state/types/state';
import { dropVacatedOriginals } from '../../utils/instances/dropVacatedOriginals';
import { settleWaves } from '../../wave';

/**
 * Settle the installed input and drop what only the settlement needed.
 * @param state - The mounted state with the operation's input installed.
 * @throws BudgetError when a limit ends the settlement: `operate` then discards the whole input, so nothing after
 * this call may run on the unsettled state.
 */
export function settle(state: State): void {
  settleWaves(state);
  state.work.heldRecords.clear();
  state.work.carried.clear();
  dropVacatedOriginals(state);
}
