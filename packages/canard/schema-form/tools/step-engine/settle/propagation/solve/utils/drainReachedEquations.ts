import { ARRAY, CELL, FLAG, LEAF, OBJECT, SELECTION } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { setLeaf } from '../../utils/cells/setLeaf';
import { flushRebinds } from '../../utils/positions/flushRebinds';
import { enqueueReaders } from '../../utils/queue/enqueueReaders';
import { popLowestRank } from '../../utils/queue/popLowestRank';
import { decide } from './decide';
import { isStale } from './isStale';
import { drainContainerEquation } from './drainReachedEquations/drainContainerEquation';
import { readDecision } from './readDecision';
import { runLoop } from './runLoop';
import { settleCell } from './settleCell';
import { store } from './store';
import { verify } from './verify';
import { settleFlipKeys } from './drainReachedEquations/settleFlipKeys';
import { applySelection } from './selection/applySelection';
import { applySelectedGate } from './selection/applySelectedGate';
import { isSelectedRule } from './selection/isSelectedRule';
import { forgetDetachedKeys } from './selection/forgetDetachedKeys';

/** Structural equations reconcile their own reached layout or binding before evaluating ordinary rules. */
const STRUCTURAL_EQUATIONS: Readonly<Partial<Record<number, (form: Form, id: number, revision: number) => void>>> = {
  [OBJECT]: drainContainerEquation,
  [ARRAY]: drainContainerEquation,
  [CELL]: settleCell,
  [SELECTION]: applySelection,
};

/** Finish the dirty equations of the current layout before admitting its recursive requests. */
export function drainReachedEquations(form: Form) {
  const rev = form.revision;
  // Rule P1a, the flush point: every input phase and every reaction passes here before the heap is popped.
  flushRebinds(form);
  while (form.heap.length) {
    const d = popLowestRank(form.heap, form.rank);
    const kind = form.kind[d];
    const reconcile = STRUCTURAL_EQUATIONS[kind];
    if (reconcile) {
      reconcile(form, d, rev);
      continue;
    }
    const T = form.tmpl[d];
    const l = form.local[d];
    if (kind === LEAF && !form.live[d]) continue;
    if (T.selectedRules?.has(l) && !isSelectedRule(form, d)) continue;
    const gate = T.boundGates?.get(l);
    if (gate) {
      applySelectedGate(form, d, gate);
      continue;
    }
    if (T.xmember[l] !== null || T.loopOf[l] >= 0) {
      runLoop(form, d);
      continue;
    }
    const c = T.readConsumed![l](form, d, T, l);
    if (!isStale(form, d, c)) {
      verify(form, d);
      continue;
    }
    const raw = T.evaluate![l](form, d, c, T, l);
    store(form, d, c, raw);
    if (form.verifiedAt[d] !== rev) form.pending.push(d);
    if (kind === LEAF) {
      setLeaf(form, d, form.readAccepted[d](form, d, form.stored[form.slot[d]]));
      continue;
    }
    if (!decide(form, d, readDecision(form, d, raw)) || kind === FLAG) continue;
    // A member formula reads its group's active gate as a value (attachment makes it stale).
    if (T.readers[l].length || form.extReaders[d]?.size) enqueueReaders(form, d);
  }
  if (form.solveFlips.length) settleFlipKeys(form);
  if (form.detachedRules?.size) forgetDetachedKeys(form);
}
