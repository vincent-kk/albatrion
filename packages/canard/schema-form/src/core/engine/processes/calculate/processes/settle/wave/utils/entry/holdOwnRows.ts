import type { ReadDecision } from '../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { markChanged } from '../../../utils/cells/markChanged';
import { holdRow } from '../../../utils/install/holdRow';

/**
 * Give rows that got a value to their array where no declaration that applies offers a field.
 * @param state - The state; journals the rows the array takes.
 * @param rows - Rows that got a value and that only a condition declares.
 * @param read - Reads the conditions that offer the rows.
 */
export function holdOwnRows(
  state: State,
  rows: Iterable<number>,
  read: ReadDecision,
): void {
  for (const row of rows) {
    // A row the array has already may wait with an original of a field, which holding it anew would drop.
    if (state.ownRows[state.slot[row]]) continue;
    if (isHeldByArray(state, row, read))
      holdRow(state, row, state.stored[state.slot[row]]);
    // The output showed the value while nobody had it, and a field that cannot read it changes nothing itself.
    else if (state.live[state.parent[row]]) markChanged(state, state.parent[row]);
  }
}
/** Tell whether a row still stands in its array without a field. */
function isHeldByArray(state: State, row: number, read: ReadDecision): boolean {
  const array = state.parent[row];
  if (state.items[array]?.[state.pos[row]] !== row) return false;
  return !isReservedName(state, row, read);
}
