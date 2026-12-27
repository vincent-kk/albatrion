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
import { isStoredWhole } from '../../../../../structures/state/utils/readings/isStoredWhole';
import { findSourceLayout } from '../../../../../structures/state/utils/selections/findSourceLayout';
import { readOwnKeys } from '../readOwnKeys';

/**
 * Take what a row holds by address, hidden fields and values without a field included.
 * @param state - The state; read only.
 * @param item - The row, or an address in it.
 * @returns The portion.
 */
export function takePortion(state: State, item: number): Portion {
  const slot = state.slot[item];
  const id = findSourceLayout(state, item);
  const source = state.stored[slot];
  const waiting = state.unplaced[slot];
  if (
    state.kind[id] === ARRAY &&
    !isStoredWhole(state, id) &&
    Array.isArray(source)
  ) {
    const rows = state.items[id]!.slice(0, state.members[id]);
    return { kind: 'rows', rows: rows.map((row) => takeRow(state, row)) };
  }
  const own = isPlainObject(source) ? source : undefined;
  if (state.kind[id] !== OBJECT || own !== source)
    return waiting ?? { kind: 'whole', value: source };
  const fields = new Map(waiting?.kind === 'object' ? waiting.fields : []);
  for (const [name, [first]] of state.template[id].childByKey[
    state.local[id]
  ]!) {
    const portion = takePortion(state, state.instanceMap[id][first]);
    if (portion.kind !== 'whole' || portion.value !== undefined)
      fields.set(name, portion);
  }
  if (!own && fields.size === 0) return { kind: 'whole', value: undefined };
  return { kind: 'object', own: own && readOwnKeys(state, id, own), fields };
}

/**
 * Take what the place of a row holds: the value of the array and the original of the field apart.
 * @param state - The state; read only.
 * @param row - The row.
 * @returns Both; either can be missing.
 */
export function takeRow(state: State, row: number): PortionRow {
  const slot = state.slot[row];
  if (state.ownRows[slot])
    return { own: state.stored[slot], field: state.unplaced[slot] };
  return { own: undefined, field: takePortion(state, row) };
}
