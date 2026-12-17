import type { State } from '../../../../structures/state/types/state';

/**
 * Free the instance ranges the committing operation retired (MODEL 351: the commit retires every old descendant), so
 * later instances of the same template reuse them.
 * @param state - The mounted state at commit. Appends each `retiredNow` range to `freeRanges` under its template and
 * empties `retiredNow`.
 */
export function freeRetired(state: State) {
  const retired = state.retiredNow;
  for (let retiredIndex = 0; retiredIndex < retired.length; retiredIndex++) {
    let free = state.freeRanges.get(retired[retiredIndex][0]);
    if (free === undefined)
      state.freeRanges.set(retired[retiredIndex][0], (free = []));
    free.push(retired[retiredIndex][1]);
  }
  retired.length = 0;
}
