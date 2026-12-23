import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { isExtraKey } from './isExtraKey';
import { isReservedName } from './isReservedName';

/**
 * Read what the form shows at an address no live field owns: the value the nearest live object above it holds there.
 * Conditions read an address, not a field, so they see it.
 * @param state - The state; reads liveness and stored records.
 * @param id - An occurrence at the address, not live.
 * @returns The value, or undefined when no live object holds one there.
 */
export function readUnownedValue(state: FormReading, id: number): unknown {
  const names: string[] = [];
  let at = id;
  let up = state.parent[at];
  while (up >= 0 && !state.live[up]) {
    names.push(state.template[at].key[state.local[at]]);
    at = up;
    up = state.parent[up];
  }
  if (up < 0 || state.kind[up] !== OBJECT) return undefined;
  const key = state.template[at].key[state.local[at]];
  const record = state.stored[state.slot[up]];
  if (!isPlainObject(record)) return undefined;
  // A record not divided yet also holds the names of fields, whose values no condition reads while they are hidden.
  if (!isExtraKey(state, up, record, key) && isFieldName(state, up, key))
    return undefined;
  return names.reduceRight<unknown>(
    (value, name) =>
      isPlainObject(value) ? getOwnProperty(value, name) : undefined,
    record[key],
  );
}
/** Tell whether a name of a stored record belongs to a field. */
function isFieldName(state: FormReading, id: number, key: string): boolean {
  if (state.ownRecords.has(Object(state.stored[state.slot[id]]))) return true;
  const [first] = state.template[id].childByKey[state.local[id]]!.get(key)!;
  return isReservedName(state, state.instanceMap[id][first]);
}
