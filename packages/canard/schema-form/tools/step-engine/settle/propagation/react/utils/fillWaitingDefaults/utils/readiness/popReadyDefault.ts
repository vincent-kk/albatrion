import { popLowestRank } from '../../../../../utils/queue/popLowestRank';
import type { FillState } from '../../types/fillState';

/**
 * The first ready candidate by merge order (MODEL 253): entries are popped until one is still a candidate whose
 * group has no active direct successor group.
 * @param state - The fill's state; stale entries leave `ready`.
 * @returns The candidate's position, or -1 when no candidate is ready.
 */
export function popReadyDefault(state: FillState): number {
  while (state.ready.length) {
    const v = popLowestRank(state.ready, state.order);
    if (state.candidate[v] && state.count[state.group[v]] === 0) return v;
  }
  return -1;
}
