import { EMPTY_LIST } from '../../../structures/state/constants/empty';
import type { State } from '../../../structures/state/types/state';
import { applyCommitRules } from './utils/applyCommitRules';
import { freeRetired } from './utils/freeRetired';
import { listChangedLeaves } from './utils/listChangedLeaves';
import { listRebuilds } from './utils/listRebuilds';
import { publishGroups } from './utils/publishGroups';
import { publishNotices } from './utils/publishNotices';
import { rebuildOutputs } from './utils/rebuildOutputs';
import { resolveAsides } from './utils/resolveAsides';

/**
 * Commit the operation that has just settled: free the instances it retired, resolve set-aside subtrees, apply the
 * commit rules, rebuild the output of every live ancestor of a changed occurrence (deepest first, keeping an equal
 * output's published object), publish the new values and call the listeners of the nodes whose published value changed.
 * @param state - The mounted state after `settle`. Reads `changed`, `asides`, `flipped` and `retiredNow`; changes
 * `solved`, `published`, `freeRanges`, `lastNotify`; clears the per-operation lists it
 * consumes (`retiredNow`, `asides`, `flipped`).
 * @param loadScope - The root of an initialized subtree, or -1 for an ordinary operation.
 */
export function commit(state: State, loadScope = -1) {
  if (!state.graph.contractGates && !state.firstSolveCheckpoint) freeRetired(state);
  if (state.asides.length) resolveAsides(state);
  applyCommitRules(state, loadScope);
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
