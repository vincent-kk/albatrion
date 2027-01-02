import { isArray } from '@winglet/common-utils/filter';

import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { readUnownedValue } from '../../../../../../structures/state/utils/readings/readUnownedValue';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import { findContainerPlace } from '../findContainerPlace';

/**
 * Note the rows of a list that no field showed at an address whose first field shows something else: names, a text or a number
 * (`SettlementWork.closedRows`).
 * @param state - The state after a layout step; the snapshot has the form before it.
 * @param id - A field that appears and is no list.
 */
export function closeRows(state: State, id: number): void {
  const list = findContainerPlace(state, id, readSelection(state, id), ARRAY);
  if (list < 0 || findLiveTwin(state.snapshot, id) >= 0) return;
  const shown = readUnownedValue(state.snapshot, id);
  if (isArray(shown)) state.work.closedRows.set(list, shown.length);
}
