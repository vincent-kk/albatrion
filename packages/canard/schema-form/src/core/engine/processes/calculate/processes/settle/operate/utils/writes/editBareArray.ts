import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import { commit } from '../../../commit';
import type { State } from '../../../../../structures/state/types/state';
import { markChanged } from '../../../utils/cells/markChanged';
import { setStored } from '../../../utils/cells/setStored';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { settle } from '../settle';
import { beginOperation } from './beginOperation';

/**
 * Edit the stored source list of a bare array (an array without an item template, whose positions live in its own
 * source) by one insertion or removal, as one operation that is settled and committed.
 * @param state - The mounted state; its journal, error and change lists are reset for the operation.
 * @param array - A live array occurrence without an item template.
 * @param index - An index inside the extent: `0..length` when inserting, `0..length-1` when removing.
 * @param inserting - Whether `value` is inserted at `index` (true) or the element at `index` is removed (false).
 * @param value - The element to insert, as the caller supplied it, copied on entry here; ignored when removing.
 * @throws "unsupported: bare array edit index ..." via refuseUnsupported when `index` is outside the extent.
 */
export function editBareArray(
  state: State,
  array: number,
  index: number,
  inserting: boolean,
  value: unknown,
) {
  const at = state.slot[array];
  const stored = state.stored[at];
  const raw: unknown[] = Array.isArray(stored) ? stored.slice() : [];
  if (!(index >= 0 && index <= raw.length - (inserting ? 0 : 1)))
    refuseUnsupported(`bare array edit index ${index}`);
  beginOperation(state);
  if (inserting) raw.splice(index, 0, removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS));
  else raw.splice(index, 1);
  setStored(state, at, raw);
  markChanged(state, array);
  state.installMark = state.journalKind.length;
  settle(state);
  commit(state);
}
