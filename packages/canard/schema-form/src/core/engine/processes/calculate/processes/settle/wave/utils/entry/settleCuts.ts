import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { keepPortion } from './keepPortion';
import { takePortions } from './takePortions';

/**
 * End what the hidden places kept whose container a rule cut in this wave. Each has what the rule gave it, or nothing. One
 * that appeared in the step has taken its value already.
 * @param state - The state after the grants of a layout step; empties `cut`, `cutByList` and `severed`, journals the
 *   sources.
 */
export function settleCuts(state: State): void {
  state.work.cut.takeEach(state, takePortions, undefined);
  state.work.cutByList.clear();
  state.work.severed.takeEach(state, keepWritten, undefined);
}
/** Keep what was written to a severed field that no other place of its address shows now. */
function keepWritten(state: State, id: number): void {
  if (findLiveTwin(state, id) < 0)
    keepPortion(state, id, state.work.parked.get(state.slot[id]));
}
