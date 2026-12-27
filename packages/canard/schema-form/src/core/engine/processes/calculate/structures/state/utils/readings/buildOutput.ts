import { isEmptyObject, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { setDataProperty } from '@winglet/common-utils/object';

import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { findLiveTwin } from '../selections/findLiveTwin';
import { excludesContainer } from './excludesContainer';
import { hasNullContainerSource } from './hasNullContainerSource';
import { lacksOwnReading } from './lacksOwnReading';
import { placeSelectedChild } from './placeChild/placeSelectedChild';
import { readCachedExtras } from './readCachedExtras';
import { readExtras } from './readExtras';
import { readUnownedValue } from './readUnownedValue';

/**
 * Build a container's output from the value each live child places in it (`placeChild`). An array keeps undefined at the position of an item that places nothing; an object has no key
 * for such a child and then adds the keys it owns itself. An object whose stored source is an accepted
 * non-plain object (a Date) admits no children and reads as that object itself. An array item whose own source
 * is absent or unreadable is vacant: it reads as undefined unless a child supplies a value.
 * @param state - The state; reads `solved`, `stored` and the cached undeclared keys, which it refreshes when the
 *   stored object changed.
 * @param id - A live object or array occurrence id.
 * @param read - The frozen reaction projection when the current Solve is not the source.
 * @param reserve - Keep omitted declared keys as invisible places in a private commit twin.
 * @returns A new array or object, the stored non-plain object, or undefined for a vacant item.
 */
export function buildOutput(
  state: FormReading,
  id: number,
  read?: (child: number) => unknown,
  reserve = false,
): unknown {
  if (hasNullContainerSource(state, id)) return null;
  if (excludesContainer(state, id)) return undefined;
  const isVacant = lacksOwnReading(state, id);
  if (isVacant && state.kind[id] === ARRAY) return undefined;
  const placeChild = state.placeChild;
  if (state.kind[id] === ARRAY) {
    const list = state.items[id]!;
    const out = new Array(state.members[id]);
    for (let outIndex = 0; outIndex < out.length; outIndex++) {
      const child = list[outIndex];
      out[outIndex] = placeChild[child](state, child, read);
    }
    return out;
  }
  const at = state.slot[id];
  const stored = state.stored[at];
  if (
    stored !== null &&
    typeof stored === 'object' &&
    !Array.isArray(stored) &&
    !isPlainObject(stored)
  )
    return stored;
  const template = state.template[id];
  const instanceMap = state.instanceMap[id];
  const out: Record<string, unknown> = {};
  // Declared children lead in authored order. The object's own keys follow in stored order.
  if (readCachedExtras(state, id, at) === undefined) readExtras(state, id, at);
  const extras = state.extrasList[at];
  const children = template.children[state.local[id]];
  // A record the open step has yet to divide holds the names of its fields too: they show as their addresses read.
  const isUndivided =
    state.graph.hasConditions &&
    isPlainObject(stored) &&
    !state.ownRecords.has(stored);
  for (let childIndex = 0; childIndex < children.length; childIndex++) {
    const child = instanceMap[children[childIndex]];
    let value = placeChild[child](state, child, read);
    if (value === undefined && isUndivided && findLiveTwin(state, child) < 0)
      value = readUnownedValue(state, child);
    const key = template.key[children[childIndex]];
    if (value !== undefined) setDataProperty(out, key, value);
    else if (
      reserve &&
      !hasOwnProperty(out, key) &&
      !extras?.some(([name]) => name === key)
    )
      reserveOutputKey(state, id, child, out, key);
  }
  if (extras !== null)
    for (let extraIndex = 0; extraIndex < extras.length; extraIndex++)
      setDataProperty(out, extras[extraIndex][0], extras[extraIndex][1]);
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
  const positions = state.template[id].childByKey[state.local[id]]?.get(key);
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
