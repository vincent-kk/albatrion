import type { Form } from '../../../../../structures/state/types/form';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';
import { isMisfit } from '../../../../../structures/state/utils/readings/isMisfit';
import { readOutput } from '../../../../../structures/state/utils/readings/readOutput';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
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
  const names = form.template[id].members[form.local[id]]!;
  if (
    value !== undefined &&
    !(Array.isArray(value) && value.length === names.length)
  ) {
    return;
  }
  const up = form.parent[id];
  const template = form.template[up];
  const instanceMap = form.instanceMap[up];
  const writes: [number, unknown][] = [];
  for (let nameIndex = 0; nameIndex < names.length; nameIndex++) {
    let target = findLiveChild(form, up, names[nameIndex]);
    if (target < 0) target = instanceMap[template.childByKey[form.local[up]]!.get(names[nameIndex])![0]];
    const itemValue = value === undefined ? undefined : value[nameIndex];
    if (isDeepSame(itemValue, readOutput(form, target)) && !isMisfit(form, target))
      continue;
    writes.push([target, itemValue]);
  }
  runWrites(form, writes, manual);
}
