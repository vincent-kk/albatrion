import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { findLayoutTwin } from '../selections/findLayoutTwin';

/**
 * Fold stored portions independently of liveness and accepted output. Only the installed array source
 * determines the sequence's extent, and object keys follow declared order then stored extras.
 * @param state - The committed core state.
 * @param id - The retained occurrence at a surviving address.
 * @returns The kept value or undefined when no portion survives.
 */
export function readKeptValue(state: FormReading, id: number): unknown {
  const source = state.stored[state.slot[id]];
  if (state.template[id].selections?.has(state.local[id])) {
    const layout = findLayoutTwin(state, id, isArray(source) ? ARRAY : OBJECT);
    const object = layout < 0 ? findLayoutTwin(state, id, OBJECT) : -1;
    if (layout >= 0) id = layout;
    else if (object >= 0) id = object;
  }
  if (state.kind[id] === ARRAY) {
    if (!isArray(source)) return source;
    const items = state.items[id]!;
    return Array.from({ length: state.members[id] }, (_, index) =>
      readKeptValue(state, items[index]),
    );
  }
  if (state.kind[id] !== OBJECT) return source;
  const graph = state.template[id];
  const local = state.local[id];
  const value: Record<string, unknown> = {};
  for (const [name, children] of graph.childByKey[local]!) {
    const portion = readKeptValue(state, state.instanceMap[id][children[0]]);
    if (portion !== undefined) setDataProperty(value, name, portion);
  }
  if (isPlainObject(source)) {
    for (const key of Object.keys(source))
      if (!graph.childByKey[local]!.has(key) && source[key] !== undefined)
        setDataProperty(value, key, source[key]);
    return value;
  }
  return Object.keys(value).length ? value : source;
}
