import type { State } from '../../../../../structures/state/types/state';
import { settleFlag } from './settleFlags/settleFlag';

/**
 * Decide the reached presentation rules on the settled values. Nothing calculates from them, so they run once and only
 * for the form the input ends with.
 * @param state - The settled state; empties `flagQueue` and journals the decisions.
 */
export function settleFlags(state: State): void {
  const { flagQueue } = state.work;
  if (flagQueue.size > 0) flagQueue.takeEach(state, settleFlag, undefined);
}
