import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { EMPTY } from '../../../../../../structures/state/constants/empty';
import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../../structures/state/utils/address/findLiveChild';
import { isMisfit } from '../../../../../../structures/state/utils/readings/isMisfit';
import { isOwnValue } from '../../../../../../structures/state/utils/readings/isOwnValue';
import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import type { FieldWrite } from '../../writes/runWrites';
import { overlayRecord } from './overlayRecord';

/**
 * Collect effective writes for a plain object merge in patch order: a portion equal to the field's own value is none.
 * @param state - The operation's initial solved readings and retained sources.
 * @param id - The declared object that receives this patch.
 * @param patch - The copied patch, including explicitly cleared names.
 * @param writes - The ordered writes to append before starting the operation.
 */
export function collectMergeWrites(state: State, id: number, patch: Record<string, unknown>, writes: FieldWrite[]): void {
  if (state.template[id].propertyRegions?.has(state.local[id])) {
    writes.push([id, overlayRecord(undefined, patch)]);
    return;
  }
  const hasGates = state.graph.contractGates;
  const named = state.template[id].childByKey[state.local[id]]!;
  const stored = state.stored[state.slot[id]];
  const own = isPlainObject(stored) ? stored : undefined;
  if (!own && needsObjectSource(state, id)) writes.push([id, EMPTY, null]);
  for (const key of Object.keys(patch)) {
    const portion = patch[key];
    const ids = named.get(key);
    if (!ids) {
      const before = own && getOwnProperty(own, key);
      const value = hasGates && isPlainObject(portion) ? overlayRecord(before, portion) : portion;
      if (!isDeepSame(value, before)) writes.push([id, value, key]);
      continue;
    }
    const liveChild = findLiveChild(state, id, key);
    const child = liveChild < 0 ? state.instanceMap[id][ids[0]] : liveChild;
    if (isPlainObject(portion) && state.kind[child] === OBJECT) collectMergeWrites(state, child, portion, writes);
    else {
      const isKept = hasGates && liveChild < 0;
      const before = isKept ? state.stored[state.slot[child]] : state.solved[child];
      const value = isPlainObject(portion) ? overlayRecord(hasGates ? before : undefined, portion) : portion;
      if (!(isKept ? isDeepSame(value, before) : isOwnValue(state, child, value)) || isMisfit(state, child)) writes.push([child, value]);
    }
  }
}

/**
 * Tell whether the record patch installs an object at an address without a stored record.
 * @param state - The current readings and sources.
 * @param id - The object receiving the record patch.
 * @returns Whether an explicit record installs a source even if there are no effective child writes.
 */
function needsObjectSource(state: State, id: number): boolean {
  return !state.live[id] || isMisfit(state, id) || isOwnValue(state, id, undefined);
}
