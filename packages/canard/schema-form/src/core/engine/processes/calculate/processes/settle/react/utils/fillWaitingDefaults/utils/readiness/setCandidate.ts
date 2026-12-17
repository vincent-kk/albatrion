import type { FillState } from '../../types/fillState';
import { propagateActive } from './propagateActive';

/**
 * Sets a position's candidate flag and carries the change to its group's count, the activity of the groups that
 * reach it, and the ready heap.
 * @param fillState - The fill's state.
 * @param position - A position of P.
 * @param flag - Its candidacy now.
 */
export function setCandidate(fillState: FillState, position: number, flag: boolean) {
  if (fillState.candidate[position] === flag) return;
  const groupIndex = fillState.group[position];
  fillState.candidate[position] = flag;
  fillState.candidates += flag ? 1 : -1;
  fillState.has[groupIndex] += flag ? 1 : -1;
  if (flag && fillState.count[groupIndex] === 0) fillState.ready.push(position);
  propagateActive(fillState, groupIndex);
}
