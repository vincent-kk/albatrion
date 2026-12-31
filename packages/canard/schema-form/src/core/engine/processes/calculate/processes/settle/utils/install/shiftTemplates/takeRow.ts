import { isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type {
  Portion,
  PortionRow,
} from '../../../../../structures/state/types/portion';
import type { State } from '../../../../../structures/state/types/state';
import { findSourceLayout } from '../../../../../structures/state/utils/selections/findSourceLayout';
import { readOwnKeys } from '../readOwnKeys';
import { joinParts } from './takeRow/joinParts';

/**
 * Take what the place of a row holds: the value of the array and the original of the field apart, and what a reset gives it.
 * @param state - The state; the records of the objects' own keys join `ownRecords`.
 * @param row - The row.
 * @returns What the place holds; every part can be empty.
 */
export function takeRow(state: State, row: number): PortionRow {
  return {
    own: state.ownRows[state.slot[row]],
    field: takePortion(state, row),
    original: state.original[row],
  };
}
/** Take what the row, or an address in it, holds by address, hidden fields and values without a field included. */
function takePortion(state: State, item: number): Portion {
  const slot = state.slot[item];
  const id = findSourceLayout(state, item);
  const source = state.stored[slot];
  const waiting = state.unplaced[slot];
  if (state.kind[id] === ARRAY && Array.isArray(source)) {
    const rows = state.items[id]!.slice(0, state.members[id]);
    return { kind: 'rows', rows: rows.map((row) => takeRow(state, row)) };
  }
  const own = isPlainObject(source) ? source : undefined;
  if (state.kind[id] !== OBJECT || own !== source)
    return joinParts(state, waiting, source);
  const fields = new Map(waiting?.kind === 'object' ? waiting.fields : []);
  for (const [name, [first]] of state.contentTemplate[id].childByKey[
    state.contentLocal[id]
  ]!) {
    const portion = takePortion(state, state.contentMap[id][first]);
    if (portion.kind !== 'whole' || portion.value !== undefined)
      fields.set(name, portion);
  }
  if (!own && fields.size === 0) return { kind: 'whole', value: undefined };
  const record = own && readOwnKeys(state, id, own);
  if (record) state.ownRecords.add(record);
  return { kind: 'object', own: record, fields };
}
