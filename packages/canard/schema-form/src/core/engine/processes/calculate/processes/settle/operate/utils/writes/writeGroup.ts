import { isArray } from '@winglet/common-utils/filter';

import type { State } from '../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';
import { changesNothing } from './changesNothing';
import { type FieldWrite, runWrites } from './runWrites';

/**
 * Write a virtual group: its member fields are written in member order as one operation, each dropped when equal to
 * its own value and not misfit. A value that is neither `undefined` nor an array with one element per member
 * is ignored without an operation.
 * @param state - The mounted state; changed through `runWrites`.
 * @param id - A live virtual group occurrence.
 * @param value - A value already copied on entry: `undefined` (clears every member) or a tuple of the members' values.
 */
export function writeGroup(state: State, id: number, value: unknown) {
  const names = state.template[id].members[state.local[id]]!;
  if (
    value !== undefined &&
    !(isArray(value) && value.length === names.length)
  ) {
    return;
  }
  const up = state.parent[id];
  const template = state.contentTemplate[up];
  const instanceMap = state.contentMap[up];
  const writes: FieldWrite[] = [];
  for (let nameIndex = 0; nameIndex < names.length; nameIndex++) {
    let target = findLiveChild(state, up, names[nameIndex]);
    if (target < 0)
      target =
        instanceMap[
          template.childByKey[state.contentLocal[up]]!.get(names[nameIndex])![0]
        ];
    const itemValue = value === undefined ? undefined : value[nameIndex];
    if (changesNothing(state, target, itemValue)) continue;
    writes.push({ kind: 'value', target, value: itemValue });
  }
  runWrites(state, writes);
}
