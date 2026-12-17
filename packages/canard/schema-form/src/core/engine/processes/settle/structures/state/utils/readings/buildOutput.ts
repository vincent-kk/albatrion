import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { removeUndefined, setDataProperty } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../constants/copyRemoveUndefinedOptions';
import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { hasNullContainerSource } from './hasNullContainerSource';
import { placeSelectedChild } from './placeChild/placeSelectedChild';
import { readCachedExtras } from './readCachedExtras';
import { readExtras } from './readExtras';

/**
 * Build a container's output from the value each live child places in it (`placeChild`). An array with no item template publishes a
 * copy of each stored element, the same copy while the stored element is the same object (a published value replaces
 * only what changed); an array fills an absent or empty item with its placeholder; an object omits an undefined, `''` or empty container child (`omitEmpty`) and then adds the
 * undeclared keys held with its slot. An object whose stored source is an accepted non-plain object (a Date) admits no
 * children and reads as that object itself (MODEL 140; the product reads it so, acceptanceReading.test.ts:79).
 * @param form - The form; reads `solved`, `stored` and the cached undeclared keys, which it refreshes when the
 *   stored object changed.
 * @param id - A live object or array occurrence id.
 * @param read - The frozen reaction projection when the current Solve is not the source.
 * @param reserve - Keep omitted declared keys as invisible places in a private commit twin.
 * @returns A new array or object, or the stored non-plain object.
 */
export function buildOutput(form: Form, id: number, read?: (child: number) => unknown, reserve = false): unknown {
  if (hasNullContainerSource(form, id)) return null;
  if (
    form.kind[id] === ARRAY &&
    form.template[id].template[form.local[id]] === null
  ) {
    // A bare array publishes a copy of its source's positions; an element already published keeps its copy.
    const storedValue = form.stored[form.slot[id]];
    if (!Array.isArray(storedValue)) return [];
    const out = new Array(storedValue.length);
    for (let index = 0; index < storedValue.length; index++) out[index] = typeof storedValue[index] === 'object' && storedValue[index] !== null ? readBareCopy(form.bareCopies, storedValue[index]) : storedValue[index];
    return out;
  }
  const placeChild = form.placeChild;
  if (form.kind[id] === ARRAY) {
    const list = form.items[id]!;
    const out = new Array(form.members[id]);
    for (let outIndex = 0; outIndex < out.length; outIndex++) {
      const child = list[outIndex];
      out[outIndex] = placeChild[child](form, child, read);
    }
    return out;
  }
  const at = form.slot[id];
  const stored = form.stored[at];
  if (stored !== null && typeof stored === 'object' && !Array.isArray(stored) && !isPlainObject(stored)) return stored;
  const template = form.template[id];
  const instanceMap = form.instanceMap[id];
  const out: Record<string, unknown> = {};
  // Declared children lead in authored order. Undeclared keys follow in stored order.
  if (readCachedExtras(form, id, at) === undefined) readExtras(form, id, at);
  const children = template.children[form.local[id]];
  for (let childIndex = 0; childIndex < children.length; childIndex++) {
    const child = instanceMap[children[childIndex]];
    const value = placeChild[child](form, child, read);
    const key = template.key[children[childIndex]];
    if (value !== undefined) setDataProperty(out, key, value);
    else if (reserve && !hasOwnProperty(out, key)) reserveOutputKey(form, id, child, out, key);
  }
  const extras = form.extrasList[at];
  if (extras !== null)
    for (let extraIndex = 0; extraIndex < extras.length; extraIndex++) setDataProperty(out, extras[extraIndex][0], extras[extraIndex][1]);
  return out;
}

/**
 * Reserve a missing key only when its live value is read at one stable place.
 * @param form - The current form with compiled placements.
 * @param id - The container being projected.
 * @param child - The occurrence currently supplying no value.
 * @param output - The private twin under construction.
 * @param key - A name whose reserved place would precede later keys.
 */
function reserveOutputKey(form: Form, id: number, child: number, output: Record<string, unknown>, key: string): void {
  const positions = form.template[id].childByKey[form.local[id]]?.get(key);
  if (positions && positions.length > 1 && form.placeChild[child] !== placeSelectedChild) return;
  Object.defineProperty(output, key, { value: undefined, writable: true, configurable: true });
}

/** The published copy of one stored element, made on first use. */
function readBareCopy(copies: WeakMap<object, unknown>, element: object): unknown {
  let copy = copies.get(element);
  if (copy === undefined) copies.set(element, (copy = removeUndefined(element, COPY_REMOVE_UNDEFINED_OPTIONS)));
  return copy;
}
