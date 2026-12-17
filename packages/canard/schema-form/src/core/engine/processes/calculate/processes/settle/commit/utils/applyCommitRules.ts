import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { isWithin } from '../../../../structures/state/utils/address/isWithin';
import { setStored } from '../../utils/cells/setStored';
import { applyArrayDeparture } from './applyCommitRules/applyArrayDeparture';
import { isRetainedPosition } from '../../../../structures/state/utils/address/isRetainedPosition';
import { resolveDepartureSource } from './applyCommitRules/resolveDepartureSource';
import { applyDeparture } from './applyCommitRules/applyDeparture';
import { readInstalledSources } from './applyCommitRules/readInstalledSources';

/**
 * Apply the commit rules (MODEL The commit, lines 355-356) over the fields whose liveness flipped: an instance
 * inactive in x0 and at commit that was in L gets its source back from S0 ⊕ w; a departing field takes its own
 * departure setting, else that of its nearest departing ancestor with one.
 * @param state - The mounted state whose operation has settled. Reads `flipped`, the journal and the liveness records;
 * restores or clears stored sources through `setStored`, advances `baselineOp` and empties `flipped` (not when
 * `state.diagnostic` is set, which leaves both for the next settlement).
 * @param loadScope - The root of the empty baseline for load and scoped reset (MODEL 387), or -1 outside a load.
 */
export function applyCommitRules(state: State, loadScope: number) {
  // MODEL 345: commit rules apply to a committed solution; the diagnostic readings of a failed first Solve are none,
  // and the flip list and the baseline x0 carry to the next settlement.
  if (state.diagnostic) return;
  const flipped = state.flipped;
  const hasContractGates = state.graph.contractGates;
  if (hasContractGates || state.graph.hasSourceDependentLayout) state.committedFlips = flipped.slice();
  const base = state.baselineOp;
  state.baselineOp = state.operation + 1;
  if (flipped.length === 0) return;
  const order = orderCommitFlips(state);
  const replacements = state.departureCallbacks ? new Map<number, unknown>() : undefined;
  const op = state.operation;
  let first: Map<number, unknown> | null = null;
  for (const id of order) {
    if (state.live[id]) continue;
    const at = state.slot[id];
    if (!wasLiveInBaseline(state, id, loadScope)) {
      if (state.inLAt[id] !== op) continue;
      if (first === null) first = readInstalledSources(state);
      if (first.has(at)) {
        if (state.instrument) state.instrument.restores++;
        setStored(state, at, first.get(at));
      }
      continue;
    }
    // A departure without retention: another node type holds the slot now (MODEL line 84), so no setting applies.
    if (state.holder[at] !== state.template[id].ntype[state.local[id]]) continue;
    if (hasContractGates && !isRetainedPosition(state, id)) continue;
    if (state.manual) continue;
    const source = resolveDepartureSource(state, id, base, replacements);
    if (!source) continue;
    if (hasContractGates && state.kind[id] === ARRAY) applyArrayDeparture(state, id, source.value);
    else applyDeparture(state, at, source.value);
  }
  flipped.length = 0;
}

/**
 * Order candidates for commit; registered resolvers observe the preceding layout's preorder.
 * @param state - The state whose liveness changed.
 * @returns The candidates in commit order.
 */
function orderCommitFlips(state: State): readonly number[] {
  const flipped = state.flipped;
  flipped.sort(state.graph.contractGates ? (left, right) => state.depth[left] - state.depth[right] || left - right : (left, right) => left - right);
  return state.departureCallbacks?.order(flipped) ?? flipped;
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
