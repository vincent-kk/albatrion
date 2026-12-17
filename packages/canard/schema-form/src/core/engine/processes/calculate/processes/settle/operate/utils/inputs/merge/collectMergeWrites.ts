import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { EMPTY } from '../../../../../../structures/state/constants/empty';
import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../../structures/state/types/form';
import { findLiveChild } from '../../../../../../structures/state/utils/address/findLiveChild';
import { isMisfit } from '../../../../../../structures/state/utils/readings/isMisfit';
import { readOutput } from '../../../../../../structures/state/utils/readings/readOutput';
import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import type { FieldWrite } from '../../writes/runWrites';
import { overlayRecord } from './overlayRecord';

/**
 * Collect effective writes for a plain object merge in patch order (MODEL 278).
 * @param form - The operation's initial solved readings and retained sources.
 * @param id - The declared object that receives this patch.
 * @param patch - The copied patch, including explicitly cleared names.
 * @param writes - The ordered writes to append before starting the operation.
 */
export function collectMergeWrites(form: Form, id: number, patch: Record<string, unknown>, writes: FieldWrite[]): void {
  if (form.template[id].propertyRegions?.has(form.local[id])) {
    writes.push([id, overlayRecord(undefined, patch)]);
    return;
  }
  const hasGates = form.graph.contractGates;
  const named = form.template[id].childByKey[form.local[id]]!;
  const stored = form.stored[form.slot[id]];
  const own = isPlainObject(stored) ? stored : undefined;
  if (hasGates && !own && needsObjectSource(form, id)) writes.push([id, EMPTY, null]);
  for (const key of Object.keys(patch)) {
    const portion = patch[key];
    const ids = named.get(key);
    if (!ids) {
      const before = own && getOwnProperty(own, key);
      const value = hasGates && isPlainObject(portion) ? overlayRecord(before, portion) : portion;
      if (!isDeepSame(value, before)) writes.push([id, value, key]);
      continue;
    }
    const liveChild = findLiveChild(form, id, key);
    const child = liveChild < 0 ? form.instanceMap[id][ids[0]] : liveChild;
    if (isPlainObject(portion) && form.kind[child] === OBJECT) collectMergeWrites(form, child, portion, writes);
    else {
      const before = hasGates && liveChild < 0 ? form.stored[form.slot[child]] : readOutput(form, child);
      const value = isPlainObject(portion) ? overlayRecord(hasGates ? before : undefined, portion) : portion;
      if (!isDeepSame(value, before) || isMisfit(form, child)) writes.push([child, value]);
    }
  }
}

/**
 * Tell whether the record patch installs an object at an address without a stored record.
 * @param form - The current readings and sources.
 * @param id - The object receiving the record patch.
 * @returns Whether an explicit record installs a source even if there are no effective child writes.
 */
function needsObjectSource(form: Form, id: number): boolean {
  return !form.live[id] || isMisfit(form, id) || readOutput(form, id) === undefined;
}
