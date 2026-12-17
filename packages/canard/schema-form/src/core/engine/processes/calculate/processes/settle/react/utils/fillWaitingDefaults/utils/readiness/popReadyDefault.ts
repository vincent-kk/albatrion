import type { FillState } from '../../types/fillState';

/**
 * The first ready candidate by merge order (MODEL 253): entries are popped until one is still a candidate whose
 * group has no active direct successor group.
 * @param fillState - The fill's state; stale entries leave `ready`.
 * @returns The candidate's position, or -1 when no candidate is ready.
 */
export function popReadyDefault(fillState: FillState): number {
  while (!fillState.ready.isEmpty()) {
    const equation = fillState.ready.pop()!;
    if (fillState.candidate[equation] && fillState.count[fillState.group[equation]] === 0) return equation;
  }
  return -1;
}
