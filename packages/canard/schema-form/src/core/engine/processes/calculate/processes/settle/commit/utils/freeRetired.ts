import type { State } from '../../../../structures/state/types/state';

/**
 * Free the instance ranges the committing operation retired, so
 * later instances of the same template reuse them. The copies the engine kept of the outputs in them go with the lifetimes:
 * a range can wait long for its next instance. Nothing undoes the operation any more, so nothing has to be put back.
 * @param state - The mounted state at commit. Gives up `twin`, `solvedTwin` and `twinEnd` of the ended numbers and appends
 *   each `retiredNow` range to `freeRanges` under its template; from
 * here on a number that was `ended` belongs to whichever row takes it. No row takes one before the input has ended.
 */
export function freeRetired(state: State) {
  for (const id of state.work.ended) {
    state.twin[id] = state.solvedTwin[id] = null;
    state.twinEnd[id] = undefined;
  }
  const retired = state.retiredNow;
  for (let retiredIndex = 0; retiredIndex < retired.length; retiredIndex++) {
    let free = state.freeRanges.get(retired[retiredIndex][0]);
    if (free === undefined)
      state.freeRanges.set(retired[retiredIndex][0], (free = []));
    free.push(retired[retiredIndex][1]);
  }
}
