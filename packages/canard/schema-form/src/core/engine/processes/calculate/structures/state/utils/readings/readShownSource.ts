import { setDataProperty } from '@winglet/common-utils/object';
import { isPlainObject } from '@winglet/common-utils/filter';

import { ARRAY, OBJECT, VIRTUAL } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { findLiveTwin } from '../selections/findLiveTwin';
import { isExtraKey } from './isExtraKey';
import { isStoredWhole } from './isStoredWhole';

/**
 * Read a row as the value it is without its fields: the sources of the fields that show and the keys of its objects. What
 * hidden fields keep is no part of it.
 * @param state - The form; read only.
 * @param row - An occurrence at the address of the row, or at one below it.
 * @returns The value, or undefined when nothing shows there.
 */
export function readShownSource(state: FormReading, row: number): unknown {
  const live = findLiveTwin(state, row);
  const id = live < 0 ? row : live;
  const source = state.stored[state.slot[id]];
  if (live < 0) return state.ownRows[state.slot[id]] ? source : undefined;
  if (isStoredWhole(state, id)) return source;
  if (state.kind[id] === ARRAY && Array.isArray(source))
    return state.items[id]!.map((item) => readShownSource(state, item));
  if (state.kind[id] !== OBJECT || !isPlainObject(source ?? {})) return source;
  const value: Record<string, unknown> = {};
  for (const [name, [first]] of state.template[id].childByKey[
    state.local[id]
  ]!) {
    const child = state.instanceMap[id][first];
    if (state.kind[child] === VIRTUAL) continue;
    const portion = readShownSource(state, child);
    if (portion !== undefined) setDataProperty(value, name, portion);
  }
  if (isPlainObject(source))
    for (const key of Object.keys(source))
      if (isExtraKey(state, id, source, key))
        setDataProperty(value, key, source[key]);
  return source === undefined && Object.keys(value).length === 0
    ? undefined
    : value;
}
