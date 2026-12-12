import { ARRAY, VIRTUAL } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { copyValue } from '../values/copyValue';
import { isEmptyObject } from '../values/isEmptyObject';
import { isRecord } from '../values/isRecord';
import { isExtraKey } from './isExtraKey';
import { isMisfit } from './isMisfit';
import { isStoredWhole } from './isStoredWhole';
import { setOwnKey } from '../values/setOwnKey';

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
  if (isStoredWhole(form, id)) return copyValue(form.stored[at]);
  if (kind === ARRAY) {
    const items = form.items[id]!;
    const out = new Array<unknown>(form.members[id]);
    for (let i = 0; i < out.length; i++) out[i] = collectSource(form, items[i], emptyItem);
    return out;
  }
  const base = form.stored[at];
  if (base !== undefined && !isRecord(base)) return copyValue(base);
  const T = form.tmpl[id];
  const byKey = T.childByKey[form.local[id]]!;
  const out: Record<string, unknown> = {};
  if (isRecord(base))
    for (const k of Object.keys(base))
      if (isExtraKey(byKey, base, k)) setOwnKey(out, k, copyValue(base[k]));
  const m = form.inst[id];
  for (const [name, list] of byKey) {
    if (form.kind[m[list[0]]] === VIRTUAL) continue;
    let c = m[list[0]];
    for (const x of list) if (form.live[m[x]]) c = m[x];
    const v = collectSource(form, c, emptyItem);
    if (v !== undefined) setOwnKey(out, name, v);
  }
  return base === undefined && isEmptyObject(out) ? undefined : out;
}

/** Whether an item position holds `null` while its live item has no value and is no misfit. */
function isEmptyItem(form: Form, id: number): boolean {
  const parent = form.parent[id];
  return form.stored[form.slot[id]] === null && parent >= 0 && form.kind[parent] === ARRAY && form.solved[id] === undefined && !isMisfit(form, id);
}
