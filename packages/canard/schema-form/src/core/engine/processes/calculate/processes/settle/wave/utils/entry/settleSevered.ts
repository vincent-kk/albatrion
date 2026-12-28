import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { holdRow } from '../../../utils/install/holdRow';
import { keepPortion } from './keepPortion';

/**
 * End what the hidden fields kept whose object or list a rule ended in this wave. Each keeps what the rule gave it, or
 * nothing. One that appeared in the step has taken its value already, and a row the list has itself stays with the list.
 * @param state - The state after the grants of a layout step; empties `severed`, journals the sources.
 */
export function settleSevered(state: State): void {
  state.work.severed.takeEach(state, settleField, undefined);
}
function settleField(state: State, id: number): void {
  if (findLiveTwin(state, id) >= 0) return;
  const own = state.ownRows[state.slot[id]];
  keepPortion(state, id);
  if (own !== undefined) holdRow(state, id, own);
}
