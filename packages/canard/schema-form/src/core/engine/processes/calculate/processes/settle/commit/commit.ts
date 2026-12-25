import { EMPTY_LIST } from '../../../structures/state/constants/empty';
import type { State } from '../../../structures/state/types/state';
import { freeRetired } from './utils/freeRetired';
import { listChangedLeaves } from './utils/listChangedLeaves';
import { listRebuilds } from './utils/listRebuilds';
import { publishGroups } from './utils/publishGroups';
import { publishNotices } from './utils/publishNotices';
import { rebuildOutputs } from './utils/rebuildOutputs';
import { settleBaseline } from './utils/settleBaseline';

/**
 * Commit the operation that has just settled: rebuild the output of every live ancestor of a changed occurrence (deepest
 * first, keeping an equal output's published object) and publish the new values. Then close the operation: from there on
 * nothing undoes it, so what the next operation relies on changes last.
 * @param state - The mounted state after `settle`; consumes `changed`, `flipped` and `retiredNow`, and changes `solved`,
 *   `published`, `freeRanges` and `lastNotify`. Until the operation closes, every change is journaled.
 */
export function commit(state: State) {
  const { changed } = state;
  state.lastNotify = changed.length
    ? publishChanges(state, changed)
    : EMPTY_LIST;
  settleBaseline(state);
  freeRetired(state);
}
/** Rebuild and publish what the changed occurrences alter. */
function publishChanges(state: State, changed: readonly number[]): number[] {
  const count = changed.length;
  listRebuilds(state, changed, count, state.operation);
  const notify = listChangedLeaves(state, changed, count);
  rebuildOutputs(state, notify);
  publishNotices(state, notify);
  publishGroups(state, changed, count, notify);
  return notify;
}
