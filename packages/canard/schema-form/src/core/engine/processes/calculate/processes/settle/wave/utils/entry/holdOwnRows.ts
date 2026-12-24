import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { holdRow } from '../../../utils/install/holdRow';
import { isDeclaredPlace } from './isDeclaredPlace';

/**
 * Give the rows that got a value to their array where no declaration that applies offers a field, once every field of the
 * layout step has appeared. The rows of an array whose own place nothing declares stay with the branch they were written
 * under.
 * @param state - The state; empties `rows`.
 */
export function holdOwnRows(state: State): void {
  const { rows } = state.work;
  for (const row of rows)
    if (!state.ownRows[state.slot[row]] && isHeldByArray(state, row))
      holdRow(state, row, state.stored[state.slot[row]]);
  rows.length = 0;
}
/** Tell whether a row still stands in its array without a field. */
function isHeldByArray(state: State, row: number): boolean {
  const array = state.parent[row];
  if (state.items[array]?.[state.pos[row]] !== row) return false;
  return (
    findLiveTwin(state, row) < 0 &&
    !isReservedName(state, row) &&
    isDeclaredPlace(state, array)
  );
}
