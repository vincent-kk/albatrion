import { GATE } from '../../../../../structures/graph/constants/occurrenceKinds';
import { THREW } from '../../../constants/threw';
import type { State } from '../../../../../structures/state/types/state';
import {
  SWEEP_STATUS_EXHAUSTED,
  SWEEP_STATUS_UNCHANGED,
} from '../../constants/loopSweep';
import { chargeTuple, type LoopCharges } from '../chargeTuple';
import { decide } from '../decide';
import { isStale } from '../isStale';
import { markBoxesUp } from './markBoxesUp';
import { rebuildBoxes } from './rebuildBoxes';

/**
 * Runs one sweep of a loop run (MODEL 222): each member in order sees what its predecessors left, with the one
 * staleness test and evaluation of propagation; a marked container the member reads is rebuilt first. A kept gate
 * decision is the one the run started from and a throw contributes nothing (MODEL 228); a derived field that throws
 * keeps its held value. The member's tuple is charged against the loop budget (MODEL 224).
 * @param state - The mounted state; writes `solved` of the changed derived fields and, through `decide`, the gates.
 * @param ids - The component's members in sweep order.
 * @param before - Each member's `solved` when the run started, by index of `ids`.
 * @param isBox - The component's produced containers.
 * @param dirty - The containers marked for rebuilding; read, rebuilt and extended.
 * @param charges - The current loop's charge ledger by index of `ids`.
 * @param facts - Written: each member's consumed tuple of this sweep, undefined for a member the sweep skipped.
 * @param stale - Written: whether each member was stale in this sweep.
 * @param raws - Written: each member's evaluation or kept value of this sweep.
 * @returns `exhausted` when a member's charge exceeds the budget (the sweep stops at it), `changed` when a gate's
 * decision or a derived field's value changed, otherwise `unchanged`.
 */
export function sweep(
  state: State,
  ids: number[],
  before: unknown[],
  isBox: Set<number>,
  dirty: Set<number>,
  charges: LoopCharges,
  facts: (unknown[] | undefined)[],
  stale: boolean[],
  raws: unknown[],
): 'exhausted' | 'changed' | 'unchanged' {
  let changed = false;
  for (let idsIndex = 0; idsIndex < ids.length; idsIndex++) {
    const id = ids[idsIndex];
    const gate = state.kind[id] === GATE;
    if (!gate && !state.live[id]) {
      facts[idsIndex] = undefined;
      continue;
    }
    if (dirty.size) {
      const reads = state.template[id].reads[state.local[id]];
      const instanceMap = state.instanceMap[id];
      for (let readIndex = 0; readIndex < reads.length; readIndex++)
        if (dirty.has(instanceMap[reads[readIndex]])) {
          rebuildBoxes(state, dirty);
          break;
        }
    }
    const graph = state.template[id];
    const coordinate = state.local[id];
    const consumed = graph.readConsumed![coordinate](state, id, graph, coordinate);
    if (!chargeTuple(state, id, charges, idsIndex, consumed)) return SWEEP_STATUS_EXHAUSTED;
    facts[idsIndex] = consumed;
    stale[idsIndex] = isStale(state, id, consumed);
    if (gate) {
      raws[idsIndex] = stale[idsIndex] ? graph.evaluate![coordinate](state, id, consumed, graph, coordinate) : before[idsIndex];
      if (decide(state, id, raws[idsIndex] === true)) changed = true;
      continue;
    }
    const held = state.stored[state.slot[id]];
    raws[idsIndex] = stale[idsIndex] ? graph.evaluate![coordinate](state, id, consumed, graph, coordinate) : held;
    const acceptedValue = state.readAccepted[id](state, id, raws[idsIndex] === THREW ? held : raws[idsIndex]);
    if (!Object.is(acceptedValue, state.solved[id])) {
      state.solved[id] = acceptedValue;
      markBoxesUp(state, isBox, dirty, id);
      changed = true;
    }
  }
  return changed ? 'changed' : SWEEP_STATUS_UNCHANGED;
}
