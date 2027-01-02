import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { findLiveTwin } from '../selections/findLiveTwin';
import { excludesContainer } from './excludesContainer';
import { isExtraKey } from './isExtraKey';
import { isHiddenField } from './isHiddenField';
import { readMember } from '../values/readMember';
import { readUndivided } from './readUndivided';
import { readStep } from './readUnownedValue/readStep';

/**
 * Read what the form shows at an address no live field owns: the value the nearest live object above it holds there, the
 * part of a value that a field above it shows whole, or the array of a row no declaration offers, as it was written.
 * Conditions read an address, not a field, so they see it.
 * The way up to that object asks nothing of the levels it passes, and the way down ends where nothing stands, so an
 * address deep below a closed object costs no more than one just below it.
 * @param state - The form; reads liveness and stored records.
 * @param id - An occurrence at the address, not live.
 * @returns The value, or undefined when nothing that shows holds one there.
 */
export function readUnownedValue(state: FormReading, id: number): unknown {
  const { live, parent, selectionAt } = state;
  const passed: number[] = [];
  let at = id;
  let up = parent[at];
  while (up >= 0 && !live[up]) {
    // An address of one type has no other one that could show there.
    const plan = selectionAt[up];
    const twin = plan && plan.twins.length > 1 ? findLiveTwin(state, up) : -1;
    if (twin >= 0)
      return readBelow(state, readUndivided(state, twin), [...passed, at]);
    passed.push(at);
    at = up;
    up = parent[up];
  }
  if (up < 0) return undefined;
  const whole = readUndivided(state, up);
  if (whole !== undefined) return readBelow(state, whole, [...passed, at]);
  if (excludesContainer(state, up)) return undefined;
  // A row without a value of the array waits for its layout step, or its own `active` hides it.
  if (state.kind[up] === ARRAY)
    return readBelow(state, state.ownRows[state.slot[at]], passed);
  if (state.kind[up] !== OBJECT) return undefined;
  const key = state.template[at].key[state.local[at]];
  const record = state.stored[state.slot[up]];
  if (!isPlainObject(record)) return undefined;
  // A record not divided yet also holds the names of fields, whose values no condition reads while they are hidden.
  if (!isExtraKey(state, up, record, key) && isFieldName(state, up, key))
    return undefined;
  return readBelow(state, getOwnProperty(record, key), passed);
}
/** Follow the passed occurrences down from the value at the outermost one, as far as a value stands. */
function readBelow(
  state: FormReading,
  value: unknown,
  passed: readonly number[],
): unknown {
  let index = passed.length;
  while (index-- > 0 && value !== undefined) {
    const step = readStep(state, state.parent[passed[index]], passed[index]);
    // The value tells what a step is: a field can be named like a position of a list, and an object can have a key with the number of a row.
    value = readMember(value, isArray(value) ? Number(step) : String(step));
  }
  return value;
}
/** Tell whether a name of a stored record belongs to a field, which a divided record holds no portion of. */
function isFieldName(state: FormReading, id: number, key: string): boolean {
  if (state.ownRecords.has(Object(state.stored[state.slot[id]]))) return true;
  const [first] =
    state.contentTemplate[id].childByKey[state.contentLocal[id]]!.get(key)!;
  return isHiddenField(state, state.contentMap[id][first]);
}
