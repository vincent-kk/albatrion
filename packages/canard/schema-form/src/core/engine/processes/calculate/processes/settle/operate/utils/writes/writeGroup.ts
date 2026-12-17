import type { State } from '../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';
import { isMisfit } from '../../../../../structures/state/utils/readings/isMisfit';
import { readOutput } from '../../../../../structures/state/utils/readings/readOutput';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { runWrites } from './runWrites';

/**
 * Write a virtual group: its member fields are written in member order as one operation, each dropped when equal to
 * its working value and not misfit. A value that is neither `undefined` nor an array with one element per member
 * is ignored without an operation.
 * @param state - The mounted state; changed through `runWrites`.
 * @param id - A live virtual group occurrence.
 * @param value - A value already copied on entry: `undefined` (clears every member) or a tuple of the members' values.
 * @param manual - Whether automatic writes are held off for this operation.
 */
export function writeGroup(
  state: State,
  id: number,
  value: unknown,
  manual: boolean,
) {
  const names = state.template[id].members[state.local[id]]!;
  if (
    value !== undefined &&
    !(Array.isArray(value) && value.length === names.length)
  ) {
    return;
  }
  const up = state.parent[id];
  const template = state.template[up];
  const instanceMap = state.instanceMap[up];
  const writes: [number, unknown][] = [];
  for (let nameIndex = 0; nameIndex < names.length; nameIndex++) {
    let target = findLiveChild(state, up, names[nameIndex]);
    if (target < 0) target = instanceMap[template.childByKey[state.local[up]]!.get(names[nameIndex])![0]];
    const itemValue = value === undefined ? undefined : value[nameIndex];
    if (isDeepSame(itemValue, readOutput(state, target)) && !isMisfit(state, target))
      continue;
    writes.push([target, itemValue]);
  }
  runWrites(state, writes, manual);
}
