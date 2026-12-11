import { ARRAY, LEAF, VIRTUAL } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { copyValue } from '../values/copyValue';
import { isEmptyObject } from '../values/isEmptyObject';
import { isRecord } from '../values/isRecord';

/**
 * Collect the source an instance carries when it moves: its own stored source merged with its descendants'.
 * @param form - The form; reads `stored`, `items`, liveness and the template's child index, and changes nothing.
 * @param id - An occurrence id; for a name with several alternative children the live one (else the first) answers,
 *   and a virtual child contributes nothing.
 * @returns A fresh copy, or undefined when nothing is stored there.
 */
export function collectSource(form: Form, id: number): unknown {
  const at = form.slot[id];
  const kind = form.kind[id];
  if (kind === LEAF) return copyValue(form.stored[at]);
  if (kind === ARRAY) return form.items[id]!.map((x) => collectSource(form, x));
  const base = form.stored[at];
  if (base !== undefined && !isRecord(base)) return copyValue(base);
  const T = form.tmpl[id];
  const byKey = T.childByKey[form.local[id]]!;
  const out: Record<string, unknown> = {};
  if (isRecord(base))
    for (const k of Object.keys(base))
      if (!byKey.has(k) && base[k] !== undefined) out[k] = copyValue(base[k]);
  const m = form.inst[id];
  for (const [name, list] of byKey) {
    if (form.kind[m[list[0]]] === VIRTUAL) continue;
    let c = m[list[0]];
    for (const x of list) if (form.live[m[x]]) c = m[x];
    const v = collectSource(form, c);
    if (v !== undefined) out[name] = v;
  }
  return base === undefined && isEmptyObject(out) ? undefined : out;
}
