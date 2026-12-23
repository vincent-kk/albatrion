import { isPlainObject } from '@winglet/common-utils/filter';

import {
  OBJECT,
  VIRTUAL,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import { EMPTY } from '../../../../../../structures/state/constants/empty';
import type { State } from '../../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../../structures/state/utils/address/findLiveChild';
import { hasNullContainerSource } from '../../../../../../structures/state/utils/readings/hasNullContainerSource';
import { isExtraKey } from '../../../../../../structures/state/utils/readings/isExtraKey';
import { isMisfit } from '../../../../../../structures/state/utils/readings/isMisfit';
import { isOwnValue } from '../../../../../../structures/state/utils/readings/isOwnValue';
import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import { changesNothing } from '../../writes/changesNothing';
import type { FieldWrite } from '../../writes/runWrites';
import { collectHiddenWrites } from './collectHiddenWrites';
import { overlayRecord } from './overlayRecord';

/** The writes of one merge. */
export interface MergeWrites {
  /** Writes that change what the form shows, in patch order. */
  readonly shown: FieldWrite[];
  /** Portions of hidden fields, which only count for a field that appears by the same input. */
  readonly hidden: FieldWrite[];
}

/**
 * Collect the writes of a plain object merge in patch order: a portion equal to the field's own value is none. A name
 * no live field reads overlays the object's own keys.
 * @param state - The state before the operation.
 * @param id - The live object that receives this patch.
 * @param patch - The copied patch, including explicitly cleared names.
 * @param writes - Gains the writes.
 */
export function collectMergeWrites(
  state: State,
  id: number,
  patch: Record<string, unknown>,
  writes: MergeWrites,
): void {
  const { shown, hidden } = writes;
  if (state.template[id].propertyRegions?.has(state.local[id])) {
    shown.push([id, overlayRecord(undefined, patch)]);
    return;
  }
  const named = state.template[id].childByKey[state.local[id]]!;
  const stored = state.stored[state.slot[id]];
  const own = isPlainObject(stored) ? stored : undefined;
  if (
    !own &&
    (hasNullContainerSource(state, id) ||
      isMisfit(state, id) ||
      isOwnValue(state, id, undefined))
  )
    shown.push([id, EMPTY, null]);
  for (const key of Object.keys(patch)) {
    const portion = patch[key];
    const [first] = named.get(key) ?? [];
    const field = first === undefined ? -1 : state.instanceMap[id][first];
    const isGroup = field >= 0 && state.kind[field] === VIRTUAL;
    const child = isGroup ? field : findLiveChild(state, id, key);
    if (child < 0) {
      const before =
        own && isExtraKey(state, id, own, key) ? own[key] : undefined;
      const value = isPlainObject(portion)
        ? overlayRecord(before, portion)
        : portion;
      if (!isDeepSame(value, before)) shown.push([id, value, key]);
      if (field >= 0) collectHiddenWrites(state, field, portion, hidden);
    } else if (isPlainObject(portion) && state.kind[child] === OBJECT)
      collectMergeWrites(state, child, portion, writes);
    else {
      const value = isPlainObject(portion)
        ? overlayRecord(readOwnRecord(state, child), portion)
        : portion;
      if (!changesNothing(state, child, value)) shown.push([child, value]);
    }
  }
}
/** The keys an address holds for its object while it shows another type. */
function readOwnRecord(
  state: State,
  id: number,
): Record<string, unknown> | undefined {
  const record = state.stored[state.slot[id]];
  return isPlainObject(record) && state.ownRecords.has(record)
    ? record
    : undefined;
}
