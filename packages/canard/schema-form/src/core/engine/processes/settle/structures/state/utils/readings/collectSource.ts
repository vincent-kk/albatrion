import { isEmptyObject, isPlainObject } from '@winglet/common-utils/filter';
import { removeUndefined, setDataProperty } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../constants/copyRemoveUndefinedOptions';
import { ARRAY, VIRTUAL } from '../../../graph/constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { isExtraKey } from './isExtraKey';
import { isMisfit } from './isMisfit';
import { isStoredWhole } from './isStoredWhole';

/**
 * Collect the source an instance carries when it moves: its own stored source merged with its descendants'; a leaf or
 * an untemplated array carries its stored payload whole (`isStoredWhole`). With an
 * empty-item token, as an input compares its emission (contract `FormEngine.readStored`; product
 * `readInputComparisonLeaf.ts:20-31`), an item position whose stored source is `null` while its live item holds no
 * value and is no misfit (an empty item, MODEL 144) collects the token instead of `null`.
 * @param form - The form; reads `stored`, `items`, liveness, solved values and the template's child index, and changes nothing.
 * @param id - An occurrence id; for a name with several alternative children the live one (else the first) answers,
 *   and a virtual child contributes nothing.
 * @param emptyItem - The token for an empty item; undefined collects `null` there.
 * @returns A fresh copy, or undefined when nothing is stored there.
 */
export function collectSource(form: Form, id: number, emptyItem?: unknown): unknown {
  const at = form.slot[id];
  const kind = form.kind[id];
  if (emptyItem !== undefined && isEmptyItem(form, id)) return emptyItem;
  if (isStoredWhole(form, id)) return removeUndefined(form.stored[at], COPY_REMOVE_UNDEFINED_OPTIONS);
  if (kind === ARRAY) {
    const items = form.items[id]!;
    const out = new Array<unknown>(form.members[id]);
    for (let outIndex = 0; outIndex < out.length; outIndex++) out[outIndex] = collectSource(form, items[outIndex], emptyItem);
    return out;
  }
  const base = form.stored[at];
  if (base !== undefined && !isPlainObject(base)) return removeUndefined(base, COPY_REMOVE_UNDEFINED_OPTIONS);
  const template = form.template[id];
  const byKey = template.childByKey[form.local[id]]!;
  const out: Record<string, unknown> = {};
  if (isPlainObject(base))
    for (const key of Object.keys(base))
      if (isExtraKey(byKey, base, key)) setDataProperty(out, key, removeUndefined(base[key], COPY_REMOVE_UNDEFINED_OPTIONS));
  const instanceMap = form.instanceMap[id];
  for (const [name, list] of byKey) {
    if (form.kind[instanceMap[list[0]]] === VIRTUAL) continue;
    let candidateChild = instanceMap[list[0]];
    for (const occurrence of list) if (form.live[instanceMap[occurrence]]) candidateChild = instanceMap[occurrence];
    const sourceValue = collectSource(form, candidateChild, emptyItem);
    if (sourceValue !== undefined) setDataProperty(out, name, sourceValue);
  }
  return base === undefined && isEmptyObject(out) ? undefined : out;
}

/** Whether an item position holds `null` while its live item has no value and is no misfit. */
function isEmptyItem(form: Form, id: number): boolean {
  const parent = form.parent[id];
  return form.stored[form.slot[id]] === null && parent >= 0 && form.kind[parent] === ARRAY && form.solved[id] === undefined && !isMisfit(form, id);
}
