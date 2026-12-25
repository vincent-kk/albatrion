import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { setObjectSource } from './setObjectSource';
import { placePortion } from './placePortion';
import { readPortion } from './shiftTemplates/readPortion';
import { storeHidden } from './storeHidden';

/**
 * Drop what an object or an array holds at the address of a field that is live now. The field reads its own source, never this value.
 * @param state - The state; journals the record or the source of the row.
 * @param id - A live field.
 */
export function releaseKey(state: State, id: number): void {
  const parent = state.parent[id];
  if (state.ownRows[state.slot[id]]) return releaseOwnRow(state, id);
  if (parent < 0 || state.kind[parent] !== OBJECT) return;
  const record = state.stored[state.slot[parent]];
  const key = state.template[id].key[state.local[id]];
  if (
    !isPlainObject(record) ||
    !state.ownRecords.has(record) ||
    !hasOwnProperty(record, key)
  )
    return;
  const { [key]: _, ...rest } = record;
  state.ownRecords.add(rest);
  setObjectSource(state, parent, rest, true, [key]);
}
/** Drop the value an array showed at the place of a row, and give the field back what it held there before. */
function releaseOwnRow(state: State, id: number): void {
  const original = state.unplaced[state.slot[id]];
  storeHidden(state, id, original && readPortion(original));
  if (original) placePortion(state, id, original);
}
