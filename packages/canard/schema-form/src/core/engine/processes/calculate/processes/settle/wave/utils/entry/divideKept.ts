import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findSourceLayout } from '../../../../../structures/state/utils/selections/findSourceLayout';
import { divideRecord } from '../../../utils/install/divideRecord';
import { holdOwnPlace } from '../../../utils/install/holdOwnPlace';
import { listFields } from '../../../utils/install/listFields';
import { wasFieldName } from '../../../utils/install/wasFieldName';
import { readDecided } from './readDecided';

/**
 * Divide a kept value by the declarations that applied as the wave started: the others left their names to the object and
 * their rows to the list.
 * @param state - The state after the step; journals the records and the sources below the address.
 * @param at - An occurrence at the address of the value.
 */
export function divideKept(state: State, at: number): void {
  // A field of one type without children has nothing to divide.
  if (state.kind[at] === LEAF && !state.selectionAt[at]) return;
  const id = findSourceLayout(state, at);
  // The value is divided here, so no later step divides it once more (`divideLoaded`).
  state.work.loadedContainers.delete(id);
  if (state.kind[id] === ARRAY)
    for (const row of state.items[id]!.slice(0, state.members[id])) {
      state.work.rows.delete(row);
      holdOwnPlace(state, row, readDecided(state.snapshot));
      divideKept(state, row);
    }
  if (state.kind[id] !== OBJECT) return;
  divideRecord(state, id, wasFieldName);
  for (const field of listFields(state, id)) divideKept(state, field);
}
