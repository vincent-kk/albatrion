import { EMPTY_LIST } from '../../../structures/state/constants/empty';
import type { State } from '../../../structures/state/types/state';
import { collectDirty } from '../utils/outputs/collectDirty';
import { advanceSnapshot } from '../utils/snapshot/advanceSnapshot';
import { freeRetired } from './utils/freeRetired';
import { listChangedLeaves } from './utils/listChangedLeaves';
import { publishGroups } from './utils/publishGroups';
import { publishValues } from './utils/publishValues';
import { rebuildOutputs } from './utils/rebuildOutputs';
import { settleBaseline } from './utils/settleBaseline';

/**
 * Commit the operation that has just settled: rebuild the output of every live ancestor of a changed occurrence (deepest
 * first, keeping an equal output's published object) and publish the new values. Then close the operation: from there on
 * nothing undoes it, so what the next operation relies on changes last.
 * @param state - The mounted state after `settleWaves`; reads `changedOccurrences`, `flippedOccurrences` and `retiredInstances`, and changes `solved`,
 *   `published`, `freeRanges` and `lastNotify`. Until the operation closes, every change is journaled.
 */
export function commit(state: State) {
  state.lastNotify = state.changedOccurrences.length ? publishChanges(state) : EMPTY_LIST;
  // What the commit writes is no change a condition has to see.
  advanceSnapshot(state);
  settleBaseline(state);
  freeRetired(state);
}
/** Rebuild and publish what the changed occurrences alter. */
function publishChanges(state: State): number[] {
  const notify = listChangedLeaves(state);
  // The containers take the published value of what lies in them.
  publishValues(state, notify);
  rebuildOutputs(state, collectDirty(state, state.changedOccurrences), notify);
  publishGroups(state, notify);
  return notify;
}
