import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { findLiveTwin } from '../selections/findLiveTwin';
import { excludesContainer } from './excludesContainer';
import { isExtraKey } from './isExtraKey';
import { isHiddenField } from './isHiddenField';
import { readMember } from './readUnownedValue/readMember';
import { readStep } from './readUnownedValue/readStep';
import { showsOwnRow } from './showsOwnRow';

/**
 * Read what the form shows at an address no live field owns: the value the nearest live object above it holds there, or
 * the array of a row no declaration offers, as it was written. Conditions read an address, not a field, so they see it.
 * @param state - The form; reads liveness and stored records.
 * @param id - An occurrence at the address, not live.
 * @returns The value, or undefined when no live object holds one there, also below a field that shows another type.
 */
export function readUnownedValue(state: FormReading, id: number): unknown {
  const steps: (string | number)[] = [];
  const path: number[] = [];
  let at = id;
  let up = state.parent[at];
  while (up >= 0 && !state.live[up]) {
    if (findLiveTwin(state, up) >= 0) return undefined;
    steps.push(readStep(state, up, at));
    path.push(at);
    at = up;
    up = state.parent[up];
  }
  if (up < 0 || !state.live[up] || excludesContainer(state, up))
    return undefined;
  // Any other row waits for its layout step, or its own `active` hides it.
  if (state.kind[up] === ARRAY)
    return showsOwnRow(state, at)
      ? steps.reduceRight<unknown>(readMember, state.stored[state.slot[at]])
      : undefined;
  if (state.kind[up] !== OBJECT) return undefined;
  const key = state.template[at].key[state.local[at]];
  const record = state.stored[state.slot[up]];
  if (!isPlainObject(record)) return undefined;
  // A record not divided yet also holds the names of fields, whose values no condition reads while they are hidden.
  if (
    !isExtraKey(state, up, record, key) &&
    (isFieldName(state, up, key) || path.some((id) => isHiddenField(state, id)))
  )
    return undefined;
  return steps.reduceRight<unknown>(readMember, getOwnProperty(record, key));
}
/** Tell whether a name of a stored record belongs to a field, which a divided record holds no portion of. */
function isFieldName(state: FormReading, id: number, key: string): boolean {
  if (state.ownRecords.has(Object(state.stored[state.slot[id]]))) return true;
  const [first] = state.template[id].childByKey[state.local[id]]!.get(key)!;
  return isHiddenField(state, state.instanceMap[id][first]);
}
