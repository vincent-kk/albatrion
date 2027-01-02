import { isArray } from '@winglet/common-utils/filter';

import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { markChanged } from '../../../utils/cells/markChanged';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { setStored } from '../../../utils/cells/setStored';

/**
 * Let an address show an edit of its rows. While no declaration in effect gives the rows a field, another field of the address shows the list
 * whole, from its source, so the source is edited like the rows.
 * @param state - The state after the rows were edited; journals the source and marks the field that shows.
 * @param list - The list, live or hidden.
 * @param index - The first position that changes.
 * @param count - How many positions leave there.
 * @param added - What enters there.
 */
export function spliceShownList(
  state: State,
  list: number,
  index: number,
  count: number,
  added: readonly unknown[] = [],
): void {
  if (state.live[list]) return void markChanged(state, list);
  const slot = state.slot[list];
  const source = state.stored[slot];
  const field = findLiveTwin(state, list);
  if (field < 0 || !isArray(source)) return;
  const edited = [...source];
  edited.splice(index, count, ...added);
  setStored(state, slot, edited);
  if (state.kind[field] === LEAF) setLeaf(state, field, edited);
  else markChanged(state, field);
}
