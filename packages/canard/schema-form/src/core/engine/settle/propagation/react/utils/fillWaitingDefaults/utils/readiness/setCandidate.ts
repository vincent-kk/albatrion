import type { FillState } from '../../types/fillState';
import { propagateActive } from './propagateActive';
import { pushByRank } from '../../../../../utils/queue/pushByRank';

/**
 * Sets a position's candidate flag and carries the change to its group's count, the activity of the groups that
 * reach it, and the ready heap.
 * @param state - The fill's state.
 * @param position - A position of P.
 * @param flag - Its candidacy now.
 */
export function setCandidate(state: FillState, position: number, flag: boolean) {
  if (state.candidate[position] === flag) return;
  const groupIndex = state.group[position];
  state.candidate[position] = flag;
  state.candidates += flag ? 1 : -1;
  state.has[groupIndex] += flag ? 1 : -1;
  if (flag && state.count[groupIndex] === 0) pushByRank(state.ready, state.order, position);
  propagateActive(state, groupIndex);
}
