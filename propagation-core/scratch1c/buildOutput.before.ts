import { ARRAY } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { copyValue } from '../values/copyValue';
import { isEmptyOutput } from '../values/isEmptyOutput';
import { readPlaceholder } from '../values/readPlaceholder';
import { readExtras } from './readExtras';

/**
 * Build a container's output from its live children's solved values. An array fills an absent or empty item with
 * its placeholder; an object omits an undefined, `''` or empty container child (`omitEmpty`) and then adds the
 * undeclared keys held with its slot.
 * @param form - The form; reads `solved`, `stored` and the cached undeclared keys, which it refreshes when the
 *   stored object changed.
 * @param id - A live object or array occurrence id.
 * @returns A new array or object.
 */
export function buildOutput(form: Form, id: number): unknown {
  if (
    form.kind[id] === ARRAY &&
    form.tmpl[id].template[form.local[id]] === null
  ) {
    // A bare array publishes a copy of its source's positions.
    const v = form.stored[form.slot[id]];
    return Array.isArray(v) ? v.map(copyValue) : [];
  }
  if (form.kind[id] === ARRAY) {
    const list = form.items[id]!;
    const out = new Array(list.length);
    for (let i = 0; i < list.length; i++) {
      const v = form.solved[list[i]];
      out[i] =
        v !== undefined && v !== ''
          ? v
          : readPlaceholder(form.tmpl[list[i]].ntype[form.local[list[i]]]);
    }
    return out;
  }
  const T = form.tmpl[id];
  const m = form.inst[id];
  const out: Record<string, unknown> = {};
  // Key order: declared children in authored order, then undeclared keys in stored order, as the product
  // assembles it (behaviors/objectBehavior/branch/utils/assembleObjectValue.ts:62-78).
  const at = form.slot[id];
  if (form.stored[at] !== form.extrasSrc[at]) readExtras(form, id, at);
  const children = T.children[form.local[id]];
  for (let i = 0; i < children.length; i++) {
    const child = m[children[i]];
    const value = form.solved[child];
    if (value === undefined) continue;
    if (
      value === '' ||
      (typeof value === 'object' && value !== null && isEmptyOutput(value))
    )
      continue;
    out[T.key[children[i]]] = value;
  }
  const extras = form.extrasList[at];
  if (extras !== null)
    for (let i = 0; i < extras.length; i++) out[extras[i][0]] = extras[i][1];
  return out;
}
