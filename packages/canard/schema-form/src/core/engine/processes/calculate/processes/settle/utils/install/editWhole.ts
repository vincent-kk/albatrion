import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { ARRAY, LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../structures/state/utils/selections/findLayoutTwin';
import { holdRow } from './holdRow';
import { installValue } from './installValue';
import { installLeaf } from './installValue/installLeaf';

/**
 * Store what a rule made of a value that a field shows whole by an edit inside it. The hidden layouts of the address keep what
 * their fields have; the rows that a hidden list has itself are parts of the value, so they follow it. The keys of an object are all its own,
 * also in the row's next place.
 * @param state - The state in the reaction phase; journals the source and the rows. An object joins `ownRecords`.
 * @param id - The field: a leaf, or a live container that shows its source whole.
 * @param value - The edited value.
 */
export function editWhole(state: State, id: number, value: unknown): void {
  if (isPlainObject(value)) state.ownRecords.add(value);
  if (state.kind[id] === LEAF) installLeaf(state, id, value);
  else installValue(state, id, value, 'rule');
  const list = findLayoutTwin(state, id, ARRAY);
  if (list < 0 || list === id || !isArray(value)) return;
  for (let index = 0; index < state.members[list]; index++)
    holdRow(state, state.items[list]![index], value[index]);
}
