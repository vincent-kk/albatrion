import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { type Loan, listLoans } from './lendLayouts/listLoans';
import { rereadField } from './lendLayouts/rereadField';

/**
 * Let the conditions of an input first read every row that arrives at a position through the declarations of that
 * position. A row at a position the array had takes the layout that stood there, a row past the previous length shows
 * only what no condition decides. The layout is lent for that reading alone and starts nothing.
 * @param state - The state after the input was installed; empties `arrivals` and journals what it lends.
 * @returns What `returnLayouts` gives back once the conditions are decided.
 */
export function lendLayouts(state: State): readonly Loan[] {
  if (state.work.arrivals.size === 0) return [];
  const loans = listLoans(state);
  state.work.arrivals.clear();
  for (const { column, id, lent } of loans) {
    journalWrite<unknown>(state, state[column], id, state[column][id]);
    (state[column] as unknown[])[id] = lent;
  }
  for (const loan of loans) rereadField(state, loan);
  return loans;
}
