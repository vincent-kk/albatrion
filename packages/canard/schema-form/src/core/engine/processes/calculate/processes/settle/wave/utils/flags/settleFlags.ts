import { ABSENT_ROWS } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { settleAbsentRows } from './settleFlags/settleAbsentRows';
import { settleFlag } from './settleFlags/settleFlag';

/**
 * Decide the reached presentation rules on the settled values. Nothing calculates from them, so they run once and only
 * for the form the input ends with.
 * @param state - The settled state; empties `flagQueue` and journals the decisions.
 */
export function settleFlags(state: State): void {
  const { flagQueue } = state.work;
  if (flagQueue.size > 0) flagQueue.takeEach(state, settleRule, undefined);
}

/** Settle one entry of the queue, which holds flags and the rows that are not there. */
const settleRule = (state: State, id: number): void =>
  state.kind[id] === ABSENT_ROWS
    ? settleAbsentRows(state, id)
    : settleFlag(state, id);
