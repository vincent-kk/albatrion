import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { findLayoutTwin } from '../selections/findLayoutTwin';
import { isExtraKey } from './isExtraKey';

/**
 * Fold stored portions independently of liveness and accepted output. Only the installed array source
 * determines the sequence's extent, and object keys follow declared order then stored extras.
 * @param form - The committed core form.
 * @param id - The retained occurrence at a surviving address.
 * @returns The kept value or undefined when no portion survives.
 */
export function readKeptValue(form: Form, id: number): unknown {
  const source = form.stored[form.slot[id]];
  if (form.template[id].selections?.has(form.local[id])) {
    const layout = findLayoutTwin(form, id, isArray(source) ? ARRAY : OBJECT);
    const object = layout < 0 ? findLayoutTwin(form, id, OBJECT) : -1;
    if (layout >= 0) id = layout;
    else if (object >= 0) id = object;
  }
  if (form.kind[id] === ARRAY) {
    if (!isArray(source)) return source;
    const items = form.items[id]!;
    return Array.from({ length: form.members[id] }, (_, index) => readKeptValue(form, items[index]));
  }
  if (form.kind[id] !== OBJECT) return source;
  const graph = form.template[id];
  const local = form.local[id];
  const value: Record<string, unknown> = {};
  for (const [name, children] of graph.childByKey[local]!) {
    const portion = readKeptValue(form, form.instanceMap[id][children[0]]);
    if (portion !== undefined) setDataProperty(value, name, portion);
  }
  if (isPlainObject(source)) {
    for (const key of Object.keys(source))
      if (isExtraKey(graph.childByKey[local]!, source, key)) setDataProperty(value, key, source[key]);
    return value;
  }
  return Object.keys(value).length ? value : source;
}
