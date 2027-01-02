import { isPlainObject } from '@winglet/common-utils/filter';
import { removeUndefined } from '@winglet/common-utils/object';

import { WRITE_MODE_MERGE } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import {
  OBJECT,
  VIRTUAL,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import type { State } from '../../../../../structures/state/types/state';
import { MERGE_REMOVE_UNDEFINED_OPTIONS } from '../../constants/mergeRemoveUndefinedOptions';
import { copyInput } from '../writes/copyInput';
import { runWrites } from '../writes/runWrites';
import {
  type MergeWrites,
  collectMergeWrites,
} from './merge/collectMergeWrites';
import { collectWholeMerge } from './merge/collectWholeMerge';
import { write } from './write';

/**
 * Merge a patch at `id`: only the keys the patch names are written. A patch that is not a plain
 * object replaces the value; otherwise each named key overlays its declared child field by the same rule (recursing
 * into an object field, writing a value field; `undefined` removes the key). A key without a declared field overlays
 * the stored extras of its object, and an object that a leaf or a list shows whole. The writes form one operation in key order, each dropped when equal to the working
 * value and not misfit. Before the form's first operation no field has a reading, so the patch overlays
 * absent data, which contributes no keys: the merge is a whole write of the patch without its `undefined` keys.
 * @param state - The state; sets `state.hasRefusedInput` to whether the patch was refused as cyclic (then no
 * operation runs).
 * @param id - A live occurrence; a virtual group takes the patch as a whole write.
 * @param patch - A value as the caller supplied it, copied on entry here, keeping keys supplied as `undefined`.
 * @param readCopy - Receives the patch as copied on entry, the one read of the caller's value, before the operation
 * begins: whatever walks the received value can fail on its depth, and a failure must come while nothing changed.
 */
export function merge(
  state: State,
  id: number,
  patch: unknown,
  readCopy?: (copied: unknown) => void,
): void {
  const copied = copyInput(state, id, patch, [], WRITE_MODE_MERGE);
  state.hasRefusedInput = copied === CYCLIC;
  if (state.hasRefusedInput) return;
  readCopy?.(copied);
  patch = copied;
  if (
    !isPlainObject(patch) ||
    state.kind[id] === VIRTUAL ||
    state.operation === 0
  ) {
    write(
      state,
      id,
      isPlainObject(patch)
        ? removeUndefined(patch, MERGE_REMOVE_UNDEFINED_OPTIONS)
        : patch,
    );
    return;
  }
  const writes: MergeWrites = { shown: [], hidden: [] };
  if (state.kind[id] === OBJECT) collectMergeWrites(state, id, patch, writes);
  else collectWholeMerge(state, id, patch, writes);
  if (writes.shown.length > 0)
    runWrites(state, [...writes.shown, ...writes.hidden]);
}
