import { isArray } from '@winglet/common-utils/filter';

import { K_NULL } from '../../../../structures/contract/utils/kinds/kindBits';
import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../structures/state/utils/selections/findLayoutTwin';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { setStored } from '../cells/setStored';

/**
 * Leave a list that a field of another kind is about to show only the rows it has itself, as `divideRecord` leaves an object
 * its own keys. A row that a declaration gave a field is a hidden field now: it keeps its value for the list to return, and
 * its place is empty. A list the input just brought is all the other field's own and stays as it is (`divideLoaded`), unless
 * that field shares no type with the declaration of the list, which still has its rows then.
 * @param state - The state in the layout step, before the fields that appear take their values; journals the source. The rows
 *   stay as they are.
 * @param id - An occurrence at the address, of a kind that has no rows.
 */
export function divideRows(state: State, id: number): void {
  const slot = state.slot[id];
  if (!isArray(state.stored[slot])) return;
  const list = findLayoutTwin(state, id, ARRAY);
  if (list < 0) return;
  const sharesType = ((readSelection(state, id)?.accept ?? 0) & ~K_NULL) !== 0;
  if (sharesType && state.work.loaded.has(list)) return;
  const rows = state.items[list]!.slice(0, state.members[list]);
  setStored(
    state,
    slot,
    rows.map((row) => state.ownRows[state.slot[row]]),
  );
}
