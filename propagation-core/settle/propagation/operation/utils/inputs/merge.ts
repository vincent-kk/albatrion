import { CYCLIC } from '../../../constants/cyclic';
import { OBJECT } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { findLiveChild } from '../../../utils/address/findLiveChild';
import { isMisfit } from '../../../utils/readings/isMisfit';
import { readOutput } from '../../../utils/readings/readOutput';
import { dropUndefined } from '../../../utils/values/dropUndefined';
import { isDeepSame } from '../../../utils/values/isDeepSame';
import { isRecord } from '../../../utils/values/isRecord';
import { readOwnKey } from '../../../utils/values/readOwnKey';
import { copyInput } from '../writes/copyInput';
import { runWrites } from '../writes/runWrites';
import { write } from './write';

/**
 * Merge a patch at `id` (MODEL 278, 274): only the keys the patch names are written. A patch that is not a plain
 * object replaces the value; otherwise each named key overlays its declared child field by the same rule (recursing
 * into an object field, writing a value field; `undefined` removes the key). A key without a declared field overlays
 * the stored extras of its object. The writes form one operation in key order, each dropped when equal to the working
 * value and not misfit (MODEL 276). Before the form's first operation no field has a reading, so the patch overlays
 * absent data, which contributes no keys (MODEL 278): the merge is a whole write of the patch without its `undefined` keys.
 * @param form - The form; sets `form.refusedInput` to whether the patch was refused as cyclic (then no
 * operation runs).
 * @param id - A live occurrence; a non-object occurrence takes the patch as a whole write.
 * @param patch - A value as the caller supplied it, copied on entry here, keeping keys supplied as `undefined`.
 * @param manual - Whether automatic writes (formulas, defaults, injections) are held off for this operation.
 * @returns The patch as copied on entry, the one read of the caller's value (MODEL 63, 65), so the caller's touches
 * are taken from it (`pushCallerTouches`); `CYCLIC` when the patch was refused. Never mutated here.
 */
export function merge(form: Form, id: number, patch: unknown, manual = false): unknown {
  const copied = copyInput(form, id, patch, [], true);
  form.refusedInput = copied === CYCLIC;
  if (form.refusedInput) return copied;
  patch = copied;
  if (!isRecord(patch) || form.kind[id] !== OBJECT || form.operation === 0) {
    write(
      form,
      id,
      isRecord(patch) ? dropUndefined(patch) : patch,
      manual,
    );
    return copied;
  }
  const writes: [number, unknown, string?][] = [];
  const walk = (at: number, part: Record<string, unknown>) => {
    const T = form.tmpl[at];
    const m = form.inst[at];
    for (const key of Object.keys(part)) {
      const ids = T.childByKey[form.local[at]]?.get(key);
      if (!ids) {
        // MODEL 278: where the patch reaches data with no field reading, overlay the stored portion (the extras).
        const stored = form.stored[form.slot[at]];
        const before = isRecord(stored) ? readOwnKey(stored, key) : undefined;
        if (isDeepSame(part[key], before)) continue;
        writes.push([at, part[key], key]);
        continue;
      }
      let child = findLiveChild(form, at, key);
      if (child < 0) child = m[ids![0]];
      const v = part[key];
      if (isRecord(v) && form.kind[child] === OBJECT) walk(child, v);
      else {
        const value = isRecord(v) ? dropUndefined(v) : v;
        if (
          isDeepSame(value, readOutput(form, child)) &&
          !isMisfit(form, child)
        )
          continue;
        writes.push([child, value]);
      }
    }
  };
  walk(id, patch);
  runWrites(form, writes, manual);
  return copied;
}
