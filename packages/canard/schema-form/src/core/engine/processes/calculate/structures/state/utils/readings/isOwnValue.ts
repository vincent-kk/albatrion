import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  ARRAY,
  OBJECT,
  VIRTUAL,
} from '../../../graph/constants/occurrenceKinds';
import type { State } from '../../types/state';
import { resolveLiveItem } from '../selections/resolveLiveItem';
import { isDeepSame } from '../values/isDeepSame';
import { hasNullContainerSource } from './hasNullContainerSource';
import { isExtraKey } from './isExtraKey';

/**
 * Tell whether a value equals what a field itself holds, before any output option leaves something out: an empty
 * string, object or array below it counts. A container without an array or object source holds a value only when a
 * child does, so it equals `undefined` and neither `{}` nor `[]`, which its reading shows.
 * The comparison stops at the first difference and builds nothing.
 * @param state - The state; reads the solved values and the stored sources of the field's subtree.
 * @param id - A live field occurrence, or one that is not live and holds no value then.
 * @param value - The value to compare, already copied on entry; a key given as `undefined` counts as a difference.
 * @returns True when a write of `value` would change nothing the field holds.
 */
export function isOwnValue(state: State, id: number, value: unknown): boolean {
  const kind = state.kind[id];
  if (kind !== OBJECT && kind !== ARRAY)
    return isDeepSame(value, state.solved[id]);
  if (!state.live[id]) return value === undefined;
  if (hasNullContainerSource(state, id)) return value === null;
  return kind === ARRAY
    ? isOwnList(state, id, value)
    : isOwnRecord(state, id, value);
}

/** Compare an array position by position; one without an item template holds its source as it is. */
function isOwnList(state: State, id: number, value: unknown): boolean {
  const stored = state.stored[state.slot[id]];
  const source = Array.isArray(stored) ? stored : undefined;
  if (state.template[id].template[state.local[id]] === null)
    return isDeepSame(value, source);
  const count = state.members[id];
  if (!Array.isArray(value)) return value === undefined && !source && !count;
  if ((!source && !count) || value.length !== count) return false;
  // By index: a hole in a written list is a vacant position, not one to skip.
  for (let index = 0; index < count; index++)
    if (
      !isOwnValue(
        state,
        resolveLiveItem(state, state.items[id]![index]),
        value[index],
      )
    )
      return false;
  return true;
}

/** Compare an object by its live children and its undeclared keys; an opaque object is its own value. */
function isOwnRecord(state: State, id: number, value: unknown): boolean {
  const source = state.stored[state.slot[id]];
  const record = isPlainObject(source) ? source : undefined;
  if (
    !record &&
    source !== null &&
    typeof source === 'object' &&
    !Array.isArray(source)
  )
    return value === source;
  const given = isPlainObject(value) ? value : undefined;
  if (!given && (record || value !== undefined)) return false;
  const template = state.template[id];
  let matched = 0;
  for (const local of template.children[state.local[id]]) {
    const child = state.instanceMap[id][local];
    if (!state.live[child] || state.kind[child] === VIRTUAL) continue;
    const key = template.key[local];
    const isGiven = given !== undefined && hasOwnProperty(given, key);
    if (!isOwnValue(state, child, isGiven ? given[key] : undefined))
      return false;
    if (isGiven && given[key] !== undefined) matched++;
  }
  if (record) {
    const declared = template.childByKey[state.local[id]]!;
    for (const key of Object.keys(record))
      if (isExtraKey(declared, record, key)) {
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
