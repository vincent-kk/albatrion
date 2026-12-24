import type { State } from '../../../../../structures/state/types/state';
import { commit } from '../../../commit';
import { forgetParked } from '../../../utils/install/forgetParked';
import { installAt } from '../../../utils/install/installAt';
import { settle } from '../settle';
import { beginOperation } from './beginOperation';
import { writeOwnRecord } from './runWrites/writeOwnRecord';

/** An ordered change to a field, its own source (null key), or one of its undeclared keys. */
export type FieldWrite = [
  target: number,
  value: unknown,
  extraKey?: string | null,
  isPatched?: boolean,
];

/**
 * Run ordered writes (of a group write or a merge) as one operation that is settled and committed; nothing happens
 * when `writes` is empty, that is when every write was dropped.
 * @param state - The mounted state; its journal, error and change lists are reset for the operation.
 * @param writes - Entries `[target, value, extraKey?]` in write order, with values copied on entry. A named extra
 * key changes one undeclared portion (`undefined` removes it). A null key installs the object's own source while
 * keeping its declared child portions. Without an extra key, the value is installed at the occurrence; a patched one is
 * what the address holds under a patch, so the fields of its other layouts keep what the patch does not name. Their
 * portions follow as writes of their own.
 */
export function runWrites(state: State, writes: FieldWrite[]) {
  if (writes.length === 0) return;
  beginOperation(state);
  for (const [target, value, extraKey, isPatched] of writes)
    if (extraKey !== undefined) writeOwnRecord(state, target, value, extraKey);
    else {
      installAt(state, target, value, 'input');
      if (isPatched) forgetPortions(state, target);
    }
  settle(state);
  commit(state);
}

/** Drop the portions an installed value parked for the fields of the other layouts of its address. */
function forgetPortions(state: State, id: number): void {
  const map = state.instanceMap[id];
  for (const local of state.selectionAt[id]?.twins ?? [])
    for (const child of state.template[id].children[local] ?? [])
      if (map[local] !== id) forgetParked(state, map[child]);
}
