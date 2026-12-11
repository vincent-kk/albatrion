import { ARRAY, LEAF, OBJECT } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { isEmptyOutput } from '../../utils/values/isEmptyOutput';
import { isSame } from '../../utils/values/isSame';

/**
 * Patch an object container's previous output in one pass at commit. When `prev` was built from the same extras and
 * the changed direct children keep their presence, the result is `prev` with those children's keys replaced (a copy
 * only when one differs, else `prev` itself); this equals a full build followed by a shallow-equality check against
 * `prev` in values, key order and identity.
 * @param form - The mounted form; read only.
 * @param id - A live object occurrence.
 * @param prev - The output published for `id` by the previous commit; a non-object or an array yields `undefined`.
 * @param kids - The direct children of `id` that changed or were rebuilt in this commit.
 * @returns The patched output, or `undefined` when the shape may differ (a child enters or leaves the output, the
 * slot's stored object changed, or a kid is not a direct output child); the caller then builds in full.
 */
export function patchOutput(
  form: Form,
  id: number,
  prev: unknown,
  kids: number[],
): unknown {
  if (prev === null || typeof prev !== 'object' || Array.isArray(prev))
    return undefined;
  const at = form.slot[id];
  if (form.stored[at] !== form.extrasSrc[at]) return undefined;
  let out: Record<string, unknown> | undefined;
  for (let i = 0; i < kids.length; i++) {
    const kid = kids[i];
    const kind = form.kind[kid];
    if (
      form.parent[kid] !== id ||
      (kind !== LEAF && kind !== OBJECT && kind !== ARRAY)
    )
      return undefined;
    const key = form.tmpl[kid].key[form.local[kid]];
    let value = form.solved[kid];
    if (
      value === '' ||
      (typeof value === 'object' && value !== null && isEmptyOutput(value))
    )
      value = undefined;
    const had = Object.prototype.hasOwnProperty.call(prev, key);
    if (had !== (value !== undefined)) return undefined;
    if (!had || isSame((prev as any)[key], value)) continue;
    if (out === undefined) {
      out = { ...(prev as Record<string, unknown>) };
    }
    out[key] = value;
  }
  return out ?? prev;
}
