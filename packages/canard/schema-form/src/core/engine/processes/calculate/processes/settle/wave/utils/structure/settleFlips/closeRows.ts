import { isArray } from '@winglet/common-utils/filter';

import type { State } from '../../../../../../structures/state/types/state';
import { readUnownedValue } from '../../../../../../structures/state/utils/readings/readUnownedValue';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';

/**
 * Note the rows of a list that no field showed at an address whose first field shows names (`SettlementWork.closedRows`).
 * @param state - The state after a layout step; the snapshot has the form before it.
 * @param id - A field that appears and is no list.
 */
export function closeRows(state: State, id: number): void {
  const rows = readSelection(state, id)?.byValue?.rows;
  if (!rows || findLiveTwin(state.snapshot, id) >= 0) return;
  const shown = readUnownedValue(state.snapshot, id);
  if (isArray(shown))
    state.work.closedRows.set(state.instanceMap[id][rows.field], shown.length);
}
