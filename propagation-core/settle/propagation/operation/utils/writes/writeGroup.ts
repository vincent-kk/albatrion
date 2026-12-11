import type { Form } from '../../../types/form';
import { findLiveChild } from '../../../utils/address/findLiveChild';
import { isMisfit } from '../../../utils/readings/isMisfit';
import { readOutput } from '../../../utils/readings/readOutput';
import { isDeepSame } from '../../../utils/values/isDeepSame';
import { runWrites } from './runWrites';

/**
 * Write a virtual group: its member fields are written in member order as one operation, each dropped when equal to
 * its working value and not misfit. A value that is neither `undefined` nor an array with one element per member
 * is ignored without an operation.
 * @param form - The mounted form; changed through `runWrites`.
 * @param id - A live virtual group occurrence.
 * @param value - A value already copied on entry: `undefined` (clears every member) or a tuple of the members' values.
 * @param manual - Whether automatic writes are held off for this operation.
 */
export function writeGroup(
  form: Form,
  id: number,
  value: unknown,
  manual: boolean,
) {
  const names = form.tmpl[id].members[form.local[id]]!;
  if (
    value !== undefined &&
    !(Array.isArray(value) && value.length === names.length)
  ) {
    return;
  }
  const up = form.parent[id];
  const T = form.tmpl[up];
  const m = form.inst[up];
  const writes: [number, unknown][] = [];
  for (let i = 0; i < names.length; i++) {
    let target = findLiveChild(form, up, names[i]);
    if (target < 0) target = m[T.childByKey[form.local[up]]!.get(names[i])![0]];
    const v = value === undefined ? undefined : (value as unknown[])[i];
    if (isDeepSame(v, readOutput(form, target)) && !isMisfit(form, target))
      continue;
    writes.push([target, v]);
  }
  runWrites(form, writes, manual);
}
