import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { listFields } from '../../../utils/install/listFields';
import { storeHidden } from '../../../utils/install/storeHidden';
import { parkPortions } from './parkPortions';

/**
 * Hand the rows that appear together with a list their portions of a value that a rule only proposed, so their defaults
 * come first. A row that appears a step later keeps its portion as its own: by then it is what the list holds.
 * @param state - The state after the list stored the value; journals the sources of the rows, which have yet to take theirs.
 * @param id - A live list that appears.
 * @param value - The value.
 */
export function proposeRows(
  state: State,
  id: number,
  value: readonly unknown[],
): void {
  const items = state.items[id]!;
  for (let index = 0; index < value.length; index++) {
    const item = items[index];
    // Most rows appear later, so a row without another type is not asked twice.
    if (!state.live[item] && !state.selectionAt[item]) continue;
    const row = findLiveTwin(state, item);
    if (row < 0) continue;
    storeHidden(state, row, undefined);
    state.work.parked.set(state.slot[row], {
      value: value[index],
      isPartial: false,
    });
    handDown(state, row);
  }
}
/** Hand the portion of an object to its fields, and on to theirs. */
function handDown(state: State, id: number): void {
  const written = state.work.parked.get(state.slot[id]);
  if (!written || state.kind[id] !== OBJECT) return;
  parkPortions(state, id, written, false);
  for (const field of listFields(state, id)) {
    const live = findLiveTwin(state, field);
    if (live >= 0) handDown(state, live);
  }
}
