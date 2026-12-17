import { ARRAY, CELL, FLAG, LEAF, OBJECT, SELECTION } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { setLeaf } from '../../utils/cells/setLeaf';
import { flushRebinds } from '../../utils/positions/flushRebinds';
import { enqueueReaders } from '../../utils/queue/enqueueReaders';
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
const STRUCTURAL_EQUATIONS: Readonly<Partial<Record<number, (state: State, id: number, revision: number) => void>>> = {
  [OBJECT]: drainContainerEquation,
  [ARRAY]: drainContainerEquation,
  [CELL]: settleCell,
  [SELECTION]: applySelection,
};

/** Finish the dirty equations of the current layout before admitting its recursive requests. */
export function drainReachedEquations(state: State) {
  const rev = state.revision;
  // Rule P1a, the flush point: every input phase and every reaction passes here before the heap is popped.
  flushRebinds(state);
  while (!state.heap.isEmpty()) {
    const equation = state.heap.pop()!;
    const kind = state.kind[equation];
    const reconcile = STRUCTURAL_EQUATIONS[kind];
    if (reconcile) {
      reconcile(state, equation, rev);
      continue;
    }
    const template = state.template[equation];
    const localIndex = state.local[equation];
    if (kind === LEAF && !state.live[equation]) continue;
    if (template.selectedRules?.has(localIndex) && !isSelectedRule(state, equation)) continue;
    const gate = template.boundGates?.get(localIndex);
    if (gate) {
      applySelectedGate(state, equation, gate);
      continue;
    }
    if (template.xmember[localIndex] !== null || template.loopOf[localIndex] >= 0) {
      runLoop(state, equation);
      continue;
    }
    const consumed = template.readConsumed![localIndex](state, equation, template, localIndex);
    if (!isStale(state, equation, consumed)) {
      verify(state, equation);
      continue;
    }
    const raw = template.evaluate![localIndex](state, equation, consumed, template, localIndex);
    store(state, equation, consumed, raw);
    if (state.verifiedAt[equation] !== rev) state.pending.push(equation);
    if (kind === LEAF) {
      setLeaf(state, equation, state.readAccepted[equation](state, equation, state.stored[state.slot[equation]]));
      continue;
    }
    if (!decide(state, equation, readDecision(state, equation, raw)) || kind === FLAG) continue;
    // A member formula reads its group's active gate as a value (attachment makes it stale).
    if (template.readers[localIndex].length || state.extReaders[equation]?.size) enqueueReaders(state, equation);
  }
  if (state.solveFlips.length) settleFlipKeys(state);
  if (state.detachedRules?.size) forgetDetachedKeys(state);
}
