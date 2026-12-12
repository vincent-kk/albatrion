import { CYCLIC } from '../../../constants/cyclic';
import { OBJECT } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { copyOnEntry } from '../../../utils/values/copyOnEntry';
import { isRecord } from '../../../utils/values/isRecord';
import { setOwnKey } from '../../../utils/values/setOwnKey';

/**
 * Copy an input on entry at field `id` (MODEL 63, 65, 278): like `copyOnEntry`, and at an object field its declared
 * own keys are recognized even when non-enumerable (unknown keys only when enumerable); each key is read once.
 * Plain objects and arrays are copied; a value of any other prototype is returned as is.
 * @param form - The mounted form; read only (the template decides which keys are declared).
 * @param id - The occurrence the value is addressed to; only an object occurrence changes how keys are read.
 * @param v - A value as the caller supplied it; never mutated.
 * @param path - The containers being copied above `v`, used to detect a cycle; pass a fresh `[]` at the top.
 * @param keepUndefined - Whether a key supplied as `undefined` stays in the copy (a merge) or is dropped (a write).
 * @returns The copy, or `CYCLIC` when `v` contains a container that is its own ancestor.
 */
export function copyInput(
  form: Form,
  id: number,
  v: unknown,
  path: object[],
  keepUndefined = false,
): unknown {
  // MODEL 63, 65: the caller's value is read once, its prototype included; `isRecord` is that one read.
  if (form.kind[id] !== OBJECT || !isRecord(v)) return copyOnEntry(v, path);
  if (path.includes(v)) return CYCLIC;
  path.push(v);
  const T = form.tmpl[id];
  const named = T.childByKey[form.local[id]]!;
  // One rule, the recognized keys of an object input (MODEL 278: "declared own keys even when non-enumerable, and only
  // enumerable unknown keys"; product readInputKeyOrder.ts:14-15), read in the product's order (batchTypedRead.test.ts):
  // declared own keys in declaration order, then the enumerable unknown keys in their own order.
  const keys: string[] = [];
  for (const name of named.keys())
    if (Object.prototype.hasOwnProperty.call(v, name)) keys.push(name);
  for (const k of Object.keys(v)) if (!named.has(k)) keys.push(k);
  const copy: Record<string, unknown> = {};
  for (const k of keys) {
    const read = v[k];
    // MODEL 278: a merge "removes a key supplied as `undefined`", so a merge's copy keeps such a key;
    // a whole input's copy drops it (an absent key).
    if (read === undefined) {
      if (keepUndefined) setOwnKey(copy, k, undefined);
      continue;
    }
    let item: unknown = read;
    if (read !== null && typeof read === 'object') {
      const ids = named.get(k);
      item = ids
        ? copyInput(form, form.inst[id][ids[0]], read, path, keepUndefined)
        : copyOnEntry(read, path);
    }
    if (item === CYCLIC) return CYCLIC;
    setOwnKey(copy, k, item);
  }
  path.pop();
  return copy;
}
