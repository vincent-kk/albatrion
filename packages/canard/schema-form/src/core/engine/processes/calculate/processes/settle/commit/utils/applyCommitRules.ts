import type { State } from '../../../../structures/state/types/state';
import { isWithin } from '../../../../structures/state/utils/address/isWithin';
import { setStored } from '../../utils/cells/setStored';
import { readInstalledSources } from './applyCommitRules/readInstalledSources';

/**
 * Give each field that was inactive before the operation and is inactive at its commit, but lived during it, the source
 * the caller's install left. A departing field keeps its source.
 * @param state - The mounted state whose operation has settled. Reads `flipped`, the journal and the liveness records;
 * restores stored sources through `setStored`, advances `baselineOp` and empties `flipped` (not when
 * `state.diagnostic` is set, which leaves both for the next settlement).
 * @param loadScope - The root of the empty baseline for load and scoped reset, or -1 outside a load.
 */
export function applyCommitRules(state: State, loadScope: number) {
  // Commit rules apply to a committed solution; the diagnostic readings of a failed first Solve are none,
  // and the flip list and the baseline carry to the next settlement.
  if (state.diagnostic) return;
  const flipped = state.flipped;
  if (state.graph.contractGates || state.graph.hasSourceDependentLayout) state.committedFlips = flipped.slice();
  state.baselineOp = state.operation + 1;
  if (flipped.length === 0) return;
  const op = state.operation;
  let installed: Map<number, unknown> | null = null;
  flipped.sort(state.graph.contractGates ? (left, right) => state.depth[left] - state.depth[right] || left - right : (left, right) => left - right);
  for (const id of flipped) {
    if (state.live[id] || wasLiveInBaseline(state, id, loadScope) || state.inLAt[id] !== op) continue;
    installed ??= readInstalledSources(state);
    const at = state.slot[id];
    if (!installed.has(at)) continue;
    if (state.instrument) state.instrument.restores++;
    setStored(state, at, installed.get(at));
  }
  flipped.length = 0;
}

/**
 * Check the commit baseline for this occurrence. For gated loads it is empty inside the initialized scope.
 * @param state - The settled operation and its recorded liveness flips.
 * @param id - A field whose liveness changed.
 * @param loadScope - The initialized subtree, or -1 if no subtree was loaded.
 * @returns Whether the commit rules see this field as live at entry.
 */
function wasLiveInBaseline(state: State, id: number, loadScope: number): boolean {
  return state.wasLive[id] && (!state.graph.contractGates || loadScope < 0 || !isWithin(state, id, loadScope));
}
