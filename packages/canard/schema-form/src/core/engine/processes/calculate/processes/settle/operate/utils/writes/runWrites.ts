import type { State } from '../../../../../structures/state/types/state';
import { commit } from '../../../commit';
import { installAt } from '../../../utils/install/installAt';
import { settle } from '../settle';
import { beginOperation } from './beginOperation';
import { writeOwnRecord } from './runWrites/writeOwnRecord';

/** An ordered change to a field, its own source (null key), or one of its undeclared keys. */
export type FieldWrite = [
  target: number,
  value: unknown,
  extraKey?: string | null,
];

/**
 * Run ordered writes (of a group write or a merge) as one operation that is settled and committed; nothing happens
 * when `writes` is empty, that is when every write was dropped.
 * @param state - The mounted state; its journal, error and change lists are reset for the operation.
 * @param writes - Entries `[target, value, extraKey?]` in write order, with values copied on entry. A named extra
 * key changes one undeclared portion (`undefined` removes it). A null key installs the object's own source while
 * keeping its declared child portions. With no third member, the value is installed at the occurrence.
 */
export function runWrites(state: State, writes: FieldWrite[]) {
  if (writes.length === 0) return;
  beginOperation(state);
  for (const [target, value, extraKey] of writes)
    if (extraKey === undefined) installAt(state, target, value, 'input');
    else writeOwnRecord(state, target, value, extraKey);
  settle(state);
  commit(state);
}
