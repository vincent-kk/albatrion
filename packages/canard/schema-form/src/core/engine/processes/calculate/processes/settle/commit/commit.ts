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
 * Commit the operation that has just settled: free the instances it retired, close its liveness baseline, rebuild the
 * output of every live ancestor of a changed occurrence (deepest first, keeping an equal output's published object),
 * publish the new values and call the listeners of the nodes whose published value changed.
 * @param state - The mounted state after `settle`; consumes `changed`, `flipped` and `retiredNow`, and changes `solved`,
 * `published`, `freeRanges` and `lastNotify`.
 */
export function commit(state: State) {
  if (!state.graph.contractGates) freeRetired(state);
  settleBaseline(state);
  if (state.graph.contractGates) freeRetired(state);
  state.lastNotify = EMPTY_LIST;
  const changed = state.changed;
  if (!changed.length) return;
  const count = changed.length;
  listRebuilds(state, changed, count, state.operation);
  const notify = listChangedLeaves(state, changed, count);
  rebuildOutputs(state, notify);
  state.lastNotify = notify;
  publishNotices(state, notify);
  publishGroups(state, changed, count, notify);
}
