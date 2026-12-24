import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { isExtraKey } from './isExtraKey';
import { readSelection } from '../selections/readSelection';
import { readMember } from './readUnownedValue/readMember';
import { readStep } from './readUnownedValue/readStep';

/**
 * Read what the form shows at an address no live field owns: the value the nearest live object above it holds there, or
 * the array of an own row, as it was written. Conditions read an address, not a field, so they see it.
 * @param state - The form; reads liveness and stored records.
 * @param id - An occurrence at the address, not live.
 * @returns The value, or undefined when no live object holds one there.
 */
export function readUnownedValue(state: FormReading, id: number): unknown {
  const steps: (string | number)[] = [];
  let at = id;
  let up = state.parent[at];
  while (up >= 0 && !state.live[up] && !state.ownRows[state.slot[at]]) {
    steps.push(readStep(state, up, at));
    at = up;
    up = state.parent[up];
  }
  if (up < 0 || !state.live[up]) return undefined;
  if (state.ownRows[state.slot[at]])
    return steps.reduceRight<unknown>(readMember, state.stored[state.slot[at]]);
  if (state.kind[up] !== OBJECT) return undefined;
  const key = state.template[at].key[state.local[at]];
  const record = state.stored[state.slot[up]];
  if (!isPlainObject(record)) return undefined;
  // A record not divided yet also holds the names of fields, whose values no condition reads while they are hidden.
  if (!isExtraKey(state, up, record, key) && isFieldName(state, up, key))
    return undefined;
  return steps.reduceRight<unknown>(readMember, getOwnProperty(record, key));
}
/**
 * Tell whether a name of a stored record belongs to a field. In a record not divided yet, the declarations that applied
 * when the form was read decide, not the ones being decided from it.
 */
function isFieldName(state: FormReading, id: number, key: string): boolean {
  if (state.ownRecords.has(Object(state.stored[state.slot[id]]))) return true;
  const [first] = state.template[id].childByKey[state.local[id]]!.get(key)!;
  const child = state.instanceMap[id][first];
  const facts = readSelection(state, child);
  return facts === undefined || facts.selections.length > 0;
}
