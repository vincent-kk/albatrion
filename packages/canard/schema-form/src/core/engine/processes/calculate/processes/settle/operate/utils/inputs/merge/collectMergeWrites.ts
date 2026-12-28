import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  OBJECT,
  VIRTUAL,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../../structures/state/utils/address/findLiveChild';
import { isClosedRegion } from '../../../../../../structures/state/utils/address/isClosedRegion';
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
  const stored = state.stored[state.slot[id]];
  const own = isPlainObject(stored) ? stored : undefined;
  const isMissing =
    !own &&
    (hasNullContainerSource(state, id) ||
      isMisfit(state, id) ||
      isOwnValue(state, id, undefined));
  // Nothing is there to merge with, so the patch arrives as one value.
  if (isMissing || isClosedRegion(state, id)) {
    shown.push({
      kind: 'value',
      target: id,
      value: overlayRecord(undefined, patch),
    });
    return;
  }
  const named = state.contentTemplate[id].childByKey[state.contentLocal[id]]!;
  for (const key of Object.keys(patch)) {
    const portion = patch[key];
    const [first] = named.get(key) ?? [];
    const field = first === undefined ? -1 : state.contentMap[id][first];
    const isGroup = field >= 0 && state.kind[field] === VIRTUAL;
    const child = isGroup ? field : findLiveChild(state, id, key);
    if (child < 0) {
      const before =
        own && isExtraKey(state, id, own, key) ? own[key] : undefined;
      const value = isPlainObject(portion)
        ? overlayRecord(before, portion)
        : portion;
      if (!isDeepSame(value, before))
        shown.push({ kind: 'key', target: id, key, value });
      if (field >= 0) collectHiddenWrites(state, field, portion, hidden);
    } else if (isPlainObject(portion) && state.kind[child] === OBJECT)
      collectMergeWrites(state, child, portion, writes);
    else if (isPlainObject(portion)) {
      const value = overlayRecord(readOwnRecord(state, child), portion);
      if (!changesNothing(state, child, value))
        shown.push({ kind: 'patched', target: child, value });
      collectAlternateWrites(state, child, portion, hidden);
    } else if (!changesNothing(state, child, portion))
      shown.push({ kind: 'value', target: child, value: portion });
  }
}
/** Collect the portions for the fields of an object that an address holds while it shows another type. */
function collectAlternateWrites(
  state: State,
  id: number,
  portion: Record<string, unknown>,
  hidden: FieldWrite[],
): void {
  const map = state.instanceMap[id];
  for (const local of state.selectionAt[id]?.twins ?? [])
    for (const [key, [first]] of state.contentTemplate[map[local]].childByKey[
      state.contentLocal[map[local]]
    ] ?? [])
      if (state.kind[map[local]] === OBJECT && hasOwnProperty(portion, key))
        collectHiddenWrites(
          state,
          state.contentMap[map[local]][first],
          portion[key],
          hidden,
        );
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
