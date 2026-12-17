import { EMPTY_LIST } from '../../../structures/state/constants/empty';
import { LEAF } from '../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../structures/state/types/state';
import { readEmptyItemPlaceholder } from '../../../structures/state/utils/readings/readEmptyItemPlaceholder';
import { setStored } from '../utils/cells/setStored';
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
  // An admitted empty scalar position retains its null source if it later departs.
  if (state.graph.contractGates && !state.diagnostic) {
    for (const changed of [state.sourceTouched, state.committedFlips ?? EMPTY_LIST])
      for (const id of changed) {
        const slot = state.slot[id];
        if (state.pos[slot] < 0 || state.stored[slot] !== undefined || !state.live[id] || state.kind[id] !== LEAF) continue;
        const placeholder = readEmptyItemPlaceholder(state, id);
        if (placeholder !== undefined) setStored(state, slot, placeholder);
      }
  }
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
