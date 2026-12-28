import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { findSourceLayout } from '../selections/findSourceLayout';
import { isExtraKey } from './isExtraKey';

/**
 * Fold stored portions independently of liveness and accepted output. Only the installed array source
 * determines the sequence's extent, and object keys follow declared order then stored extras.
 * @param state - The committed core state.
 * @param id - The retained occurrence at a surviving address.
 * @returns The kept value or undefined when no portion survives.
 */
export function readKeptValue(state: FormReading, id: number): unknown {
  const own = state.ownRows[state.slot[id]];
  return own === undefined ? readKeptField(state, id) : own;
}

/**
 * Fold what the field at an address keeps, leaving out the value a list has itself at that row.
 * @param state - The committed core state.
 * @param id - The retained occurrence at a surviving address.
 * @returns The kept value or undefined when the field keeps none.
 */
export function readKeptField(state: FormReading, id: number): unknown {
  const source = state.stored[state.slot[id]];
  id = findSourceLayout(state, id);
  if (state.kind[id] === ARRAY) {
    if (!isArray(source)) return source;
    const items = state.items[id]!;
    return Array.from({ length: state.members[id] }, (_, index) =>
      readKeptValue(state, items[index]),
    );
  }
  if (state.kind[id] !== OBJECT) return source;
  const graph = state.contentTemplate[id];
  const local = state.contentLocal[id];
  const value: Record<string, unknown> = {};
  for (const [name, children] of graph.childByKey[local]!) {
    const portion = readKeptValue(state, state.contentMap[id][children[0]]);
    if (portion !== undefined) setDataProperty(value, name, portion);
  }
  if (isPlainObject(source)) {
    for (const key of Object.keys(source))
      if (isExtraKey(state, id, source, key))
        setDataProperty(value, key, source[key]);
    return value;
  }
  return Object.keys(value).length ? value : source;
}
