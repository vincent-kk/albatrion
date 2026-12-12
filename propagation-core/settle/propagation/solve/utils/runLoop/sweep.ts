import { GATE } from '../../../constants/occurrenceKinds';
import { THREW } from '../../../constants/threw';
import type { Form } from '../../../types/form';
import { readAccepted } from '../../../utils/readings/readAccepted';
import { isSameFact } from '../../../utils/values/isSameFact';
import { chargeTuple } from '../chargeTuple';
import { decide } from '../decide';
import { evaluate } from '../evaluate';
import { isStale } from '../isStale';
import { readConsumed } from '../readConsumed';
import { markBoxesUp } from './markBoxesUp';
import { rebuildBoxes } from './rebuildBoxes';

/**
 * Runs one sweep of a loop run (MODEL 222): each member in order sees what its predecessors left, with the one
 * staleness test and evaluation of propagation; a marked container the member reads is rebuilt first. A kept gate
 * decision is the one the run started from and a throw contributes nothing (MODEL 228); a derived field that throws
 * keeps its held value. The member's tuple is charged against the loop budget (MODEL 224).
 * @param form - The mounted form; writes `solved` of the changed derived fields and, through `decide`, the gates.
 * @param ids - The component's members in sweep order.
 * @param before - Each member's `solved` when the run started, by index of `ids`.
 * @param isBox - The component's produced containers.
 * @param dirty - The containers marked for rebuilding; read, rebuilt and extended.
 * @param charged - The charged tuples by index of `ids`, for `chargeTuple`.
 * @param counts - The charges by index of `ids`, for `chargeTuple`.
 * @param facts - Written: each member's consumed tuple of this sweep, undefined for a member the sweep skipped.
 * @param stale - Written: whether each member was stale in this sweep.
 * @param raws - Written: each member's evaluation or kept value of this sweep.
 * @returns `exhausted` when a member's charge exceeds the budget (the sweep stops at it), `changed` when a gate's
 * decision or a derived field's value changed, otherwise `unchanged`.
 */
export function sweep(
  form: Form,
  ids: number[],
  before: unknown[],
  isBox: Set<number>,
  dirty: Set<number>,
  charged: (unknown[] | undefined)[],
  counts: number[],
  facts: (unknown[] | undefined)[],
  stale: boolean[],
  raws: unknown[],
): 'exhausted' | 'changed' | 'unchanged' {
  let changed = false;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const gate = form.kind[id] === GATE;
    if (!gate && !form.live[id]) {
      facts[i] = undefined;
      continue;
    }
    if (dirty.size) {
      const reads = form.tmpl[id].reads[form.local[id]];
      const m = form.inst[id];
      for (let j = 0; j < reads.length; j++)
        if (dirty.has(m[reads[j]])) {
          rebuildBoxes(form, dirty);
          break;
        }
    }
    const c = readConsumed(form, id);
    if (!chargeTuple(charged, counts, i, c)) return 'exhausted';
    facts[i] = c;
    stale[i] = isStale(form, id, c);
    if (gate) {
      raws[i] = stale[i] ? evaluate(form, id, c) : before[i];
      if (decide(form, id, raws[i] === true)) changed = true;
      continue;
    }
    const held = form.stored[form.slot[id]];
    raws[i] = stale[i] ? evaluate(form, id, c) : held;
    const v = readAccepted(form, id, raws[i] === THREW ? held : raws[i]);
    if (!isSameFact(v, form.solved[id])) {
      form.solved[id] = v;
      markBoxesUp(form, isBox, dirty, id);
      changed = true;
    }
  }
  return changed ? 'changed' : 'unchanged';
}
