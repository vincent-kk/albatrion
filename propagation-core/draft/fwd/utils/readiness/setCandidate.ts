import type { FillState } from '../../types/fillState';
import { propagateActive } from './propagateActive';
import { pushReady } from './pushReady';

/**
 * Sets a position's candidate flag and carries the change to its group's count, the activity of the groups that
 * reach it, and the ready heap.
 * @param state - The fill's state.
 * @param v - A position of P.
 * @param flag - Its candidacy now.
 */
export function setCandidate(state: FillState, v: number, flag: boolean) {
  if (state.candidate[v] === flag) return;
  const g = state.group[v];
  state.candidate[v] = flag;
  state.candidates += flag ? 1 : -1;
  state.has[g] += flag ? 1 : -1;
  if (flag && state.count[g] === 0) pushReady(state, v);
  propagateActive(state, g);
}
