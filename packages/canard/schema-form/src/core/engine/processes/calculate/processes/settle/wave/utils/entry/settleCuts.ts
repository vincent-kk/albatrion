import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { keepPortion } from './keepPortion';
import { takePortions } from './takePortions';

/**
 * End what the hidden places kept whose container a rule cut in this wave. Each has what the rule gave it, or nothing. One
 * that appeared in the step has taken its value already.
 * @param state - The state after the grants of a layout step; empties `cutContainers`, `listCutContainers` and `severedFields`, journals the
 *   sources.
 */
export function settleCuts(state: State): void {
  state.work.cutContainers.takeEach(state, takePortions, undefined);
  state.work.listCutContainers.clear();
  state.work.severedFields.takeEach(state, keepWritten, undefined);
}
/** Keep what was written to a severed field that no other place of its address shows now. */
function keepWritten(state: State, id: number): void {
  if (findLiveTwin(state, id) < 0)
    keepPortion(state, id, state.work.parkedValues.get(state.slot[id]));
}
