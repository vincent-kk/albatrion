import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { VIRTUAL } from '../../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../../types/formReading';
import { isDeepSame } from '../../values/isDeepSame';
import { isExtraKey } from '../isExtraKey';

/**
 * Compare an object by its live children and its undeclared keys; an opaque object is its own value.
 * @param state - The state.
 * @param id - A live object.
 * @param value - The value to compare.
 * @param isOwn - Compares one child with a value.
 * @returns Whether the value equals what the object holds.
 */
export function isOwnRecord(
  state: FormReading,
  id: number,
  value: unknown,
  isOwn: (state: FormReading, id: number, value: unknown) => boolean,
): boolean {
  const source = state.stored[state.slot[id]];
  const record = isPlainObject(source) ? source : undefined;
  if (
    !record &&
    source !== null &&
    typeof source === 'object' &&
    !isArray(source)
  )
    return value === source;
  const given = isPlainObject(value) ? value : undefined;
  if (!given && (record || value !== undefined)) return false;
  const template = state.contentTemplate[id];
  let matched = 0;
  for (const local of template.children[state.contentLocal[id]]) {
    const child = state.contentMap[id][local];
    if (!state.live[child] || state.kind[child] === VIRTUAL) continue;
    const key = template.key[local];
    const isGiven = given !== undefined && hasOwnProperty(given, key);
    const portion = isGiven ? given[key] : undefined;
    // A source that no type reads shows nothing, and an object without the name ends it.
    if (portion === undefined && state.stored[state.slot[child]] !== undefined)
      return false;
    if (!isOwn(state, child, portion)) return false;
    if (portion !== undefined) matched++;
  }
  if (record) {
    for (const key of Object.keys(record))
      if (isExtraKey(state, id, record, key)) {
        if (
          !given ||
          !hasOwnProperty(given, key) ||
          !isDeepSame(given[key], record[key])
        )
          return false;
        matched++;
      }
  }
  return (
    !given ||
    ((record !== undefined || matched > 0) &&
      Object.keys(given).length === matched)
  );
}
