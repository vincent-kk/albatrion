import { isEmptyObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { getOwnProperty, setDataProperty } from '@winglet/common-utils/object';

import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { isOpaqueObject } from '../values/isOpaqueObject';
import { excludesContainer } from './excludesContainer';
import { hasOwnReading } from './hasOwnReading';
import { ownsName } from './ownsName';
import { placeSelectedChild } from './placeChild/placeSelectedChild';
import { readCachedExtras } from './readCachedExtras';
import { readExtras } from './readExtras';
import { readStoredCopy } from './readStoredCopy';
import { readWhole } from './readWhole';

/**
 * Build a container's output from the value each live child places in it (`placeChild`). An array keeps undefined at the position of an item that places nothing; an object has no key
 * for such a child and then adds the keys it owns itself. An object whose stored source is an accepted
 * non-plain object (a Date) admits no children and reads as that object itself. An array item whose own source
 * is absent or unreadable is vacant: it reads as undefined unless a child supplies a value.
 * @param state - The state; reads `solved`, `stored` and the cached undeclared keys, which it refreshes when the
 *   stored object changed.
 * @param id - A live object or array occurrence id.
 * @param reserve - Keep omitted declared keys as invisible places in a private commit twin.
 * @param outputs - The outputs of the containers below, as `placeChild` takes them.
 * @returns A new array or object, the stored non-plain object, or undefined for a vacant item.
 */
export function buildOutput(
  state: FormReading,
  id: number,
  reserve = false,
  outputs: readonly unknown[] = state.solved,
): unknown {
  const at = state.slot[id];
  const stored = state.stored[at];
  const whole = readWhole(state, id, stored);
  if (whole !== undefined)
    return isOpaqueObject(whole)
      ? whole
      : readStoredCopy(
          outputs === state.published ? state.publishedCopies : state.solvedCopies,
          whole,
        );
  if (excludesContainer(state, id)) return undefined;
  const isVacant = !hasOwnReading(state, id, stored);
  if (isVacant && state.kind[id] === ARRAY) return undefined;
  const placeChild = state.placeChild;
  if (state.kind[id] === ARRAY) {
    const list = state.items[id]!;
    const out = new Array(state.members[id]);
    for (let outIndex = 0; outIndex < out.length; outIndex++) {
      const child = list[outIndex];
      out[outIndex] = placeChild[child](state, child, outputs);
    }
    return out;
  }
  const template = state.contentTemplate[id];
  const instanceMap = state.contentMap[id];
  const out: Record<string, unknown> = {};
  // Declared children lead in authored order. The object's own keys follow in stored order.
  if (readCachedExtras(state, id, at) === undefined) readExtras(state, id, at);
  const extras = state.extrasList[at];
  const children = template.children[state.contentLocal[id]];
  for (let childIndex = 0; childIndex < children.length; childIndex++) {
    const child = instanceMap[children[childIndex]];
    const value = placeChild[child](state, child, outputs);
    const key = template.key[children[childIndex]];
    if (value !== undefined) setDataProperty(out, key, value);
    else if (
      reserve &&
      !hasOwnProperty(out, key) &&
      (extras === null || !ownsName(state, id, key))
    )
      reserveOutputKey(state, id, child, out, key);
  }
  if (extras !== null)
    for (let extraIndex = 0; extraIndex < extras.length; extraIndex++) {
      const [key, copy] = extras[extraIndex];
      // Consumers hold the copy, so rules get their own of what the object stores.
      const isShared = typeof copy === 'object' && outputs !== state.published;
      const value = isShared
        ? readStoredCopy(state.solvedCopies, getOwnProperty(Object(stored), key))
        : copy;
      setDataProperty(out, key, value);
    }
  return isVacant && isEmptyObject(out) ? undefined : out;
}

/**
 * Reserve a missing key only when its live value is read at one stable place.
 * @param state - The current state with compiled placements.
 * @param id - The container being projected.
 * @param child - The occurrence currently supplying no value.
 * @param output - The private twin under construction.
 * @param key - A name whose reserved place would precede later keys.
 */
function reserveOutputKey(
  state: FormReading,
  id: number,
  child: number,
  output: Record<string, unknown>,
  key: string,
): void {
  const positions = state.contentTemplate[id].childByKey[state.contentLocal[id]]?.get(key);
  if (
    positions &&
    positions.length > 1 &&
    state.placeChild[child] !== placeSelectedChild
  )
    return;
  Object.defineProperty(output, key, {
    value: undefined,
    writable: true,
    configurable: true,
  });
}
