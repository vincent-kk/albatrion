import { isPlainValueObject } from '@/schema-form/core/engine/settle/utils/readings/isPlainValueObject';

import { ARRAY } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { copyValue } from '../values/copyValue';
import { placeChild } from './placeChild';
import { readCachedExtras } from './readCachedExtras';
import { readExtras } from './readExtras';
import { setOwnKey } from '../values/setOwnKey';

/**
 * Build a container's output from the value each live child places in it (`placeChild`). An array with no item template publishes a
 * copy of each stored element, the same copy while the stored element is the same object (a published value replaces
 * only what changed); an array fills an absent or empty item with its placeholder; an object omits an undefined, `''` or empty container child (`omitEmpty`) and then adds the
 * undeclared keys held with its slot. An object whose stored source is an accepted non-plain object (a Date) admits no
 * children and reads as that object itself (MODEL 140; the product reads it so, acceptanceReading.test.ts:79).
 * @param form - The form; reads `solved`, `stored` and the cached undeclared keys, which it refreshes when the
 *   stored object changed.
 * @param id - A live object or array occurrence id.
 * @returns A new array or object, or the stored non-plain object.
 */
export function buildOutput(form: Form, id: number): unknown {
  if (
    form.kind[id] === ARRAY &&
    form.tmpl[id].template[form.local[id]] === null
  ) {
    // A bare array publishes a copy of its source's positions; an element already published keeps its copy.
    const v = form.stored[form.slot[id]];
    if (!Array.isArray(v)) return [];
    const out = new Array(v.length);
    for (let i = 0; i < v.length; i++) out[i] = typeof v[i] === 'object' && v[i] !== null ? readBareCopy(form.bareCopies, v[i]) : v[i];
    return out;
  }
  if (form.kind[id] === ARRAY) {
    const list = form.items[id]!;
    const out = new Array(form.members[id]);
    for (let i = 0; i < out.length; i++) out[i] = placeChild(form, list[i]);
    return out;
  }
  const at = form.slot[id];
  const stored = form.stored[at];
  if (stored !== null && typeof stored === 'object' && !Array.isArray(stored) && !isPlainValueObject(stored)) return stored;
  const T = form.tmpl[id];
  const m = form.inst[id];
  const out: Record<string, unknown> = {};
  // Key order: declared children in authored order, then undeclared keys in stored order, as the product
  // assembles it (behaviors/objectBehavior/branch/utils/assembleObjectValue.ts:62-78).
  if (readCachedExtras(form, id, at) === undefined) readExtras(form, id, at);
  const children = T.children[form.local[id]];
  for (let i = 0; i < children.length; i++) {
    const value = placeChild(form, m[children[i]]);
    if (value !== undefined) setOwnKey(out, T.key[children[i]], value);
  }
  const extras = form.extrasList[at];
  if (extras !== null)
    for (let i = 0; i < extras.length; i++) setOwnKey(out, extras[i][0], extras[i][1]);
  return out;
}

/** The published copy of one stored element, made on first use. */
function readBareCopy(copies: WeakMap<object, unknown>, element: object): unknown {
  let copy = copies.get(element);
  if (copy === undefined) copies.set(element, (copy = copyValue(element)));
  return copy;
}
