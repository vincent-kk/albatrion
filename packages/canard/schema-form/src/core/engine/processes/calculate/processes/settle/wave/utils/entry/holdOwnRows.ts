import type { ReadDecision } from '../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { holdRow } from '../../../utils/install/holdRow';
import { isDeclaredPlace } from './isDeclaredPlace';

/**
 * Give rows that got a value to their array where no declaration that applies offers a field. The rows of an array whose
 * own place nothing declares stay with the branch they were written under.
 * @param state - The state; journals the rows the array takes.
 * @param rows - Rows that got a value and that only a condition declares.
 * @param read - Reads the conditions when they are not the ones in effect.
 */
export function holdOwnRows(
  state: State,
  rows: readonly number[],
  read?: ReadDecision,
): void {
  for (const row of rows)
    if (!state.ownRows[state.slot[row]] && isHeldByArray(state, row, read))
      holdRow(state, row, state.stored[state.slot[row]]);
}
/** Tell whether a row still stands in its array without a field. */
function isHeldByArray(
  state: State,
  row: number,
  read?: ReadDecision,
): boolean {
  const array = state.parent[row];
  if (state.items[array]?.[state.pos[row]] !== row) return false;
  return (
    findLiveTwin(state, row) < 0 &&
    !isReservedName(state, row, read) &&
    isDeclaredPlace(state, array, read)
  );
}
