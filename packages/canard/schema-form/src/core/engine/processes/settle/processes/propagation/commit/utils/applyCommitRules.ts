import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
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
 * @param form - The mounted form whose operation has settled. Reads `flipped`, the journal and the liveness records;
 * restores or clears stored sources through `setStored`, advances `baselineOp` and empties `flipped` (not when
 * `form.diagnostic` is set, which leaves both for the next settlement).
 * @param loadScope - The root of the empty baseline for load and scoped reset (MODEL 387), or -1 outside a load.
 */
export function applyCommitRules(form: Form, loadScope: number) {
  // MODEL 345: commit rules apply to a committed solution; the diagnostic readings of a failed first Solve are none,
  // and the flip list and the baseline x0 carry to the next settlement.
  if (form.diagnostic) return;
  const flipped = form.flipped;
  const hasContractGates = form.graph.contractGates;
  if (hasContractGates || form.graph.hasSourceDependentLayout) form.committedFlips = flipped.slice();
  const base = form.baselineOp;
  form.baselineOp = form.operation + 1;
  if (flipped.length === 0) return;
  const order = orderCommitFlips(form);
  const replacements = form.departureCallbacks ? new Map<number, unknown>() : undefined;
  const op = form.operation;
  let first: Map<number, unknown> | null = null;
  for (const id of order) {
    if (form.live[id]) continue;
    const at = form.slot[id];
    if (!wasLiveInBaseline(form, id, loadScope)) {
      if (form.inLAt[id] !== op) continue;
      if (first === null) first = readInstalledSources(form);
      if (first.has(at)) {
        if (form.instrument) form.instrument.restores++;
        setStored(form, at, first.get(at));
      }
      continue;
    }
    // A departure without retention: another node type holds the slot now (MODEL line 84), so no setting applies.
    if (form.holder[at] !== form.template[id].ntype[form.local[id]]) continue;
    if (hasContractGates && !isRetainedPosition(form, id)) continue;
    if (form.manual) continue;
    const source = resolveDepartureSource(form, id, base, replacements);
    if (!source) continue;
    if (hasContractGates && form.kind[id] === ARRAY) applyArrayDeparture(form, id, source.value);
    else applyDeparture(form, at, source.value);
  }
  flipped.length = 0;
}

/**
 * Order candidates for commit; registered resolvers observe the preceding layout's preorder.
 * @param form - The form whose liveness changed.
 * @returns The candidates in commit order.
 */
function orderCommitFlips(form: Form): readonly number[] {
  const flipped = form.flipped;
  flipped.sort(form.graph.contractGates ? (left, right) => form.depth[left] - form.depth[right] || left - right : (left, right) => left - right);
  return form.departureCallbacks?.order(flipped) ?? flipped;
}

/**
 * Check the commit baseline for this occurrence. For gated loads it is empty inside the initialized scope.
 * @param form - The settled operation and its recorded liveness flips.
 * @param id - A field whose liveness changed.
 * @param loadScope - The initialized subtree, or -1 if no subtree was loaded.
 * @returns Whether the commit rules see this field as live at entry.
 */
function wasLiveInBaseline(form: Form, id: number, loadScope: number): boolean {
  return form.wasLive[id] && (!form.graph.contractGates || loadScope < 0 || !isWithin(form, id, loadScope));
}
