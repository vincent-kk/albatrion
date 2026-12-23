import type { State } from '../../../../../../structures/state/types/state';
import { collectArrivalLayout } from './collectArrivalLayout';
import { collectOpenLayout } from './collectOpenLayout';
import { type ReadEntry, readEntryState } from './readEntryState';

/** One entry a row shows in the first reading instead of its own. */
export interface Loan {
  /** `live` for a field, `solved` for the facts of a selection. */
  readonly column: 'live' | 'solved';
  readonly id: number;
  readonly own: unknown;
  readonly lent: unknown;
}
/** The layout wanted for the first reading: liveness by field, facts by selection. */
export type WantedLayout = Map<number, unknown>;

/**
 * List how the first reading of every arriving row differs from its own layout. All rows are compared before any of
 * them changes, since a moved row may stand where another one did.
 * @param state - The state after the input was installed; reads `arrivals` and the journal.
 * @returns The differences.
 */
export function listLoans(state: State): Loan[] {
  const readEntry: ReadEntry = readEntryState(state);
  const wanted: WantedLayout = new Map();
  for (const [row, arrival] of state.work.arrivals) {
    if (!state.live[state.parent[row]]) continue;
    if (arrival.occupant === undefined)
      collectOpenLayout(state, row, arrival.isNew, wanted);
    else collectArrivalLayout(state, row, arrival, readEntry, wanted);
  }
  const loans: Loan[] = [];
  for (const [id, lent] of wanted) {
    const column = typeof lent === 'boolean' ? 'live' : 'solved';
    const own = state[column][id];
    if (own !== lent) loans.push({ column, id, own, lent });
  }
  return loans;
}
