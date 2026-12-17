import { isEmptyObject, isPlainObject } from '@winglet/common-utils/filter';
import { removeUndefined, setDataProperty } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../constants/copyRemoveUndefinedOptions';
import { ARRAY, VIRTUAL } from '../../../graph/constants/occurrenceKinds';
import type { State } from '../../types/state';
import { isExtraKey } from './isExtraKey';
import { isMisfit } from './isMisfit';
import { isStoredWhole } from './isStoredWhole';

/**
 * Collect the source an instance carries when it moves: its own stored source merged with its descendants'; a leaf or
 * an untemplated array carries its stored payload whole (`isStoredWhole`). With an
 * empty-item token, as an input compares its emission (contract `Calculator.readStored`; product
 * `readInputComparisonLeaf.ts:20-31`), an item position whose stored source is `null` while its live item holds no
 * value and is no misfit (an empty item, MODEL 144) collects the token instead of `null`.
 * @param state - The state; reads `stored`, `items`, liveness, solved values and the template's child index, and changes nothing.
 * @param id - An occurrence id; for a name with several alternative children the live one (else the first) answers,
 *   and a virtual child contributes nothing.
 * @param emptyItem - The token for an empty item; undefined collects `null` there.
 * @returns A fresh copy, or undefined when nothing is stored there.
 */
export function collectSource(state: State, id: number, emptyItem?: unknown): unknown {
  const at = state.slot[id];
  const kind = state.kind[id];
  if (emptyItem !== undefined && isEmptyItem(state, id)) return emptyItem;
  if (isStoredWhole(state, id)) return removeUndefined(state.stored[at], COPY_REMOVE_UNDEFINED_OPTIONS);
  if (kind === ARRAY) {
    const items = state.items[id]!;
    const out = new Array<unknown>(state.members[id]);
    for (let outIndex = 0; outIndex < out.length; outIndex++) out[outIndex] = collectSource(state, items[outIndex], emptyItem);
    return out;
  }
  const base = state.stored[at];
  if (base !== undefined && !isPlainObject(base)) return removeUndefined(base, COPY_REMOVE_UNDEFINED_OPTIONS);
  const template = state.template[id];
  const byKey = template.childByKey[state.local[id]]!;
  const out: Record<string, unknown> = {};
  if (isPlainObject(base))
    for (const key of Object.keys(base))
      if (isExtraKey(byKey, base, key)) setDataProperty(out, key, removeUndefined(base[key], COPY_REMOVE_UNDEFINED_OPTIONS));
  const instanceMap = state.instanceMap[id];
  for (const [name, list] of byKey) {
    if (state.kind[instanceMap[list[0]]] === VIRTUAL) continue;
    let candidateChild = instanceMap[list[0]];
    for (const occurrence of list) if (state.live[instanceMap[occurrence]]) candidateChild = instanceMap[occurrence];
    const sourceValue = collectSource(state, candidateChild, emptyItem);
    if (sourceValue !== undefined) setDataProperty(out, name, sourceValue);
  }
  return base === undefined && isEmptyObject(out) ? undefined : out;
}

/** Whether an item position holds `null` while its live item has no value and is no misfit. */
function isEmptyItem(state: State, id: number): boolean {
  const parent = state.parent[id];
  return state.stored[state.slot[id]] === null && parent >= 0 && state.kind[parent] === ARRAY && state.solved[id] === undefined && !isMisfit(state, id);
}
