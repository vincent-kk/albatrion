import { isPlainObject } from '@winglet/common-utils/filter';
import { removeUndefined, setDataProperty } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import { commit } from '../../../commit';
import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { markChanged } from '../../../utils/cells/markChanged';
import { setStored } from '../../../utils/cells/setStored';
import { createContainers } from '../../../utils/install/createContainers';
import { installAt } from '../../../utils/install/installAt';
import { settle } from '../settle';
import { beginOperation } from './beginOperation';

/** An ordered change to a field, its own source (null key), or one of its undeclared keys. */
export type FieldWrite = [target: number, value: unknown, extraKey?: string | null];

/**
 * Run ordered writes (of a group write or a merge) as one operation that is settled and committed; nothing happens
 * when `writes` is empty, that is when every write was dropped.
 * @param state - The mounted state; its journal, error and change lists are reset for the operation.
 * @param writes - Entries `[target, value, extraKey?]` in write order, with values copied on entry. A named extra
 * key changes one undeclared portion (`undefined` removes it). A null key installs the object's own source while
 * keeping its declared child portions. With no third member, the value is installed at the occurrence.
 * @param manual - Whether automatic writes (formulas, defaults, injections) are held off for this operation.
 */
export function runWrites(
  state: State,
  writes: FieldWrite[],
  manual: boolean,
) {
  if (writes.length === 0) return;
  beginOperation(state);
  state.manual = manual;
  for (const [target, value, extraKey] of writes) {
    if (extraKey === undefined) {
      installAt(state, target, value, state.kind[target] !== LEAF);
      continue;
    }
    // MODEL 278: overlay one undeclared key of the object's stored source; `undefined` removes it.
    createContainers(state, target);
    const at = state.slot[target];
    let next = value;
    if (extraKey !== null) {
      const stored = state.stored[at];
      const record: Record<string, unknown> = isPlainObject(stored) ? { ...stored } : {};
      if (value === undefined) delete record[extraKey];
      else setDataProperty(record, extraKey, removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS));
      next = record;
    }
    setStored(state, at, next);
    if (state.live[target]) markChanged(state, target);
  }
  state.installMark = state.journalKind.length;
  settle(state);
  commit(state);
  state.manual = false;
}
