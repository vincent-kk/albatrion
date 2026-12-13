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
    const equation = popLowestRank(form.heap, form.rank);
    const kind = form.kind[equation];
    const reconcile = STRUCTURAL_EQUATIONS[kind];
    if (reconcile) {
      reconcile(form, equation, rev);
      continue;
    }
    const template = form.template[equation];
    const localIndex = form.local[equation];
    if (kind === LEAF && !form.live[equation]) continue;
    if (template.selectedRules?.has(localIndex) && !isSelectedRule(form, equation)) continue;
    const gate = template.boundGates?.get(localIndex);
    if (gate) {
      applySelectedGate(form, equation, gate);
      continue;
    }
    if (template.xmember[localIndex] !== null || template.loopOf[localIndex] >= 0) {
      runLoop(form, equation);
      continue;
    }
    const consumed = template.readConsumed![localIndex](form, equation, template, localIndex);
    if (!isStale(form, equation, consumed)) {
      verify(form, equation);
      continue;
    }
    const raw = template.evaluate![localIndex](form, equation, consumed, template, localIndex);
    store(form, equation, consumed, raw);
    if (form.verifiedAt[equation] !== rev) form.pending.push(equation);
    if (kind === LEAF) {
      setLeaf(form, equation, form.readAccepted[equation](form, equation, form.stored[form.slot[equation]]));
      continue;
    }
    if (!decide(form, equation, readDecision(form, equation, raw)) || kind === FLAG) continue;
    // A member formula reads its group's active gate as a value (attachment makes it stale).
    if (template.readers[localIndex].length || form.extReaders[equation]?.size) enqueueReaders(form, equation);
  }
  if (form.solveFlips.length) settleFlipKeys(form);
  if (form.detachedRules?.size) forgetDetachedKeys(form);
}
