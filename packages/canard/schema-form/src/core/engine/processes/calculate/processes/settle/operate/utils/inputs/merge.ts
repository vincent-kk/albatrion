import { isPlainObject } from '@winglet/common-utils/filter';
import { removeUndefined } from '@winglet/common-utils/object';

import {
  WRITE_MODE_MERGE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import { MERGE_REMOVE_UNDEFINED_OPTIONS } from '../../constants/mergeRemoveUndefinedOptions';
import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { copyInput } from '../writes/copyInput';
import { type FieldWrite, runWrites } from '../writes/runWrites';
import { collectMergeWrites } from './merge/collectMergeWrites';
import { write } from './write';

/**
 * Merge a patch at `id` (MODEL 278, 274): only the keys the patch names are written. A patch that is not a plain
 * object replaces the value; otherwise each named key overlays its declared child field by the same rule (recursing
 * into an object field, writing a value field; `undefined` removes the key). A key without a declared field overlays
 * the stored extras of its object. The writes form one operation in key order, each dropped when equal to the working
 * value and not misfit (MODEL 276). Before the form's first operation no field has a reading, so the patch overlays
 * absent data, which contributes no keys (MODEL 278): the merge is a whole write of the patch without its `undefined` keys.
 * @param state - The state; sets `state.refusedInput` to whether the patch was refused as cyclic (then no
 * operation runs).
 * @param id - A live occurrence; a non-object occurrence takes the patch as a whole write.
 * @param patch - A value as the caller supplied it, copied on entry here, keeping keys supplied as `undefined`.
 * @param manual - Whether automatic writes (formulas, defaults, injections) are held off for this operation.
 * @returns The patch as copied on entry, the one read of the caller's value (MODEL 63, 65), so the caller's touches
 * are taken from it (`pushCallerTouches`); `CYCLIC` when the patch was refused. Never mutated here.
 */
export function merge(state: State, id: number, patch: unknown, manual = false): unknown {
  const copied = copyInput(state, id, patch, [], WRITE_MODE_MERGE);
  state.refusedInput = copied === CYCLIC;
  if (state.refusedInput) return copied;
  patch = copied;
  if (!isPlainObject(patch) || state.kind[id] !== OBJECT || state.operation === 0) {
    write(
      state,
      id,
      isPlainObject(patch) ? removeUndefined(patch, MERGE_REMOVE_UNDEFINED_OPTIONS) : patch,
      manual,
    );
    return copied;
  }
  const writes: FieldWrite[] = [];
  collectMergeWrites(state, id, patch, writes);
  runWrites(state, writes, manual);
  return copied;
}
