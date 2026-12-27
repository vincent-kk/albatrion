import type { ReadDecision } from '../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { readPayload } from '../../../../../structures/state/utils/readings/readPayload';
import { holdRow } from '../../../utils/install/holdRow';
import { storeHidden } from '../../../utils/install/storeHidden';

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
    const isHeld = isHeldByArray(state, row, read);
    const value = readPayload(state, state.slot[row]);
    // Nothing below the row is a field's source, and a field that has it leaves the array nothing to show.
    if (isHeld) storeHidden(state, row, undefined);
    holdRow(state, row, isHeld ? value : undefined);
  }
}
/** Tell whether a row still stands in its array without a field. */
function isHeldByArray(state: State, row: number, read: ReadDecision): boolean {
  const array = state.parent[row];
  if (state.items[array]?.[state.pos[row]] !== row) return false;
  return !isReservedName(state, row, read);
}
