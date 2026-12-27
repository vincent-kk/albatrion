import { isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { Portion } from '../../../../structures/state/types/portion';
import type { State } from '../../../../structures/state/types/state';
import { isStoredWhole } from '../../../../structures/state/utils/readings/isStoredWhole';
import { findSourceLayout } from '../../../../structures/state/utils/selections/findSourceLayout';
import { journalWrite } from '../journal/journalWrite';
import { setObjectSource } from './setObjectSource';
import { storeHidden } from './storeHidden';

/**
 * Separate what a moved row holds in its new template, which stored the portion as one value. Only the original of a
 * field becomes the original of the field that the new template declares there: a key of an object does not, nor what
 * lies in a value whose place has another type. An original without a field waits in `unplaced` for a move back.
 * @param state - The state; journals the sources and what waits in `unplaced`.
 * @param item - The row, or an address in it.
 * @param portion - What the address holds.
 */
export function placePortion(
  state: State,
  item: number,
  portion: Portion,
): void {
  const id = findSourceLayout(state, item);
  const slot = state.slot[id];
  const source = state.stored[slot];
  if (state.kind[id] === OBJECT && (!source || isPlainObject(source))) {
    const { own, fields } =
      portion.kind === 'object'
        ? portion
        : { own: source && { ...source }, fields: undefined };
    if (own) state.ownRecords.add(own);
    setObjectSource(state, id, own);
    // The portion is divided already.
    state.work.loaded.delete(id);
    const rest = new Map(fields);
    for (const [name, [first]] of state.template[id].childByKey[
      state.local[id]
    ]!) {
      placeBelow(state, state.instanceMap[id][first], rest.get(name));
      rest.delete(name);
    }
    if (rest.size > 0)
      keepUnplaced(state, slot, {
        kind: 'object',
        own: undefined,
        fields: rest,
      });
  } else if (
    state.kind[id] === ARRAY &&
    !isStoredWhole(state, id) &&
    Array.isArray(source)
  )
    for (let index = 0; index < source.length; index++) {
      const row = portion.kind === 'rows' ? portion.rows[index] : undefined;
      placeBelow(state, state.items[id]![index], row);
    }
  else if (portion.kind !== 'whole') keepUnplaced(state, slot, portion);
}
/** Place what lies below an address; without an original of its own the field there starts empty. */
function placeBelow(state: State, id: number, portion?: Portion): void {
  if (portion) placePortion(state, id, portion);
  else storeHidden(state, id, undefined);
}
/** Keep originals without a field at the address they came from. */
function keepUnplaced(state: State, slot: number, portion: Portion): void {
  journalWrite(state, 'unplaced', slot);
  state.unplaced[slot] = portion;
}
