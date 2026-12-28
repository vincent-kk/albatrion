import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { Portion } from '../../../../structures/state/types/portion';
import type { State } from '../../../../structures/state/types/state';
import { findSourceLayout } from '../../../../structures/state/utils/selections/findSourceLayout';
import { journalWrite } from '../journal/journalWrite';
import { holdRow } from './holdRow';
import { setObjectSource } from './setObjectSource';
import { isEmptyPortion } from './shiftTemplates/isEmptyPortion';
import { storeHidden } from './storeHidden';

/**
 * Separate what a moved row holds in its new template, which stored the portion as one value. Every place below the row
 * keeps its owners: the original of a field goes to the field declared there, or waits in `unplaced` where none is, and
 * what an object or a list shows itself stays its own. So does all that lies in a value whose place has another type.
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
  // The portion tells who has each place, so no layout step decides that again.
  state.work.loaded.delete(id);
  state.work.rows.delete(item);
  holdRow(state, item, undefined);
  if (state.kind[id] === OBJECT && (!source || isPlainObject(source))) {
    const { own, fields } =
      portion.kind === 'object'
        ? portion
        : {
            own: isPlainObject(source) ? copyOwn(state, source) : source,
            fields: undefined,
          };
    setObjectSource(state, id, own);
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
  } else if (state.kind[id] === ARRAY && isArray(source)) {
    const rows = state.items[id]!;
    for (let index = 0; index < state.members[id]; index++) {
      // No field lay below a whole value, so its rows are all the list's own.
      const { own, field } =
        portion.kind === 'rows'
          ? portion.rows[index]
          : { own: source[index], field: undefined };
      placeBelow(state, rows[index], field);
      // What the list had shows until a layout gives the place to a field, which drops it (`releaseKey`).
      holdRow(state, rows[index], own);
    }
  } else if (portion.kind !== 'whole' || state.template[slot].isUndeclared)
    keepUnplaced(state, slot, portion);
}
/** Copy a record without a field below it, whose every name is a key of the object. */
function copyOwn(
  state: State,
  source: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  const record = { ...source };
  state.ownRecords.add(record);
  return record;
}
/** Place what lies below an address; without an original of its own the field there starts empty. */
function placeBelow(state: State, id: number, portion?: Portion): void {
  if (portion && !isEmptyPortion(portion)) placePortion(state, id, portion);
  else storeHidden(state, id, undefined);
}
/** Keep originals without a field at the address they came from. */
function keepUnplaced(state: State, slot: number, portion: Portion): void {
  journalWrite(state, 'unplaced', slot);
  state.unplaced[slot] = portion;
}
