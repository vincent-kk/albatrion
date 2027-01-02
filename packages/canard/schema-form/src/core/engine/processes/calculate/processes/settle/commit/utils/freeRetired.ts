import type { State } from '../../../../structures/state/types/state';

/**
 * Free the instance ranges the committing operation retired, so
 * later instances of the same template reuse them. What the ended rows held goes once the outcome has told of them
 * (`releaseEnded`).
 * @param state - The mounted state at commit. Appends each `retiredInstances` range to `freeRanges` under its template; from
 * here on a number that was `endedOccurrences` belongs to whichever row takes it. No row takes one before the input has ended.
 */
export function freeRetired(state: State) {
  const retired = state.retiredInstances;
  for (let retiredIndex = 0; retiredIndex < retired.length; retiredIndex++) {
    let free = state.freeRanges.get(retired[retiredIndex][0]);
    if (free === undefined)
      state.freeRanges.set(retired[retiredIndex][0], (free = []));
    free.push(retired[retiredIndex][1]);
  }
}
