import { K_ARRAY, K_NULL, K_OBJECT } from '../../constants/acceptedKinds';
import { ARRAY, LEAF } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';

/**
 * Turn an install of no value at a leaf item root into the empty item's `null` source (MODEL 144: a `null` source at
 * an array index whose selected item kinds exclude `null`, `object` and `array` is an empty item; MODEL 140: its
 * output is the `null` placeholder). The model does not say which installs create it; the tests assert it for an
 * item added without a value and an item cleared with `undefined` (emptyLeafSources.test.ts, exitPolicies.test.ts).
 *
 * @param form - the mounted form; read only.
 * @param id - an occurrence id; only a leaf that is an array's item root is affected.
 * @param value - the value about to be installed.
 * @returns `null` for an undefined value at such an item root, else `value` unchanged.
 */
export function fillEmptyItem(form: Form, id: number, value: unknown): unknown {
  if (value !== undefined) return value;
  const up = form.parent[id];
  if (up < 0 || form.kind[up] !== ARRAY || form.kind[id] !== LEAF) return value;
  return (form.tmpl[id].accept[form.local[id]] &
    (K_NULL | K_OBJECT | K_ARRAY)) ===
    0
    ? null
    : value;
}
