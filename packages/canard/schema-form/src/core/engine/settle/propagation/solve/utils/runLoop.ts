import { GATE } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { markChanged } from '../../utils/cells/markChanged';
import { enqueueReaders } from '../../utils/queue/enqueueReaders';
import { isSameFact } from '../../utils/values/isSameFact';
import {
  SWEEP_STATUS_EXHAUSTED,
  SWEEP_STATUS_UNCHANGED,
} from '../constants/loopSweep';
import type { LoopCharges } from './chargeTuple';
import { findComponent } from './findComponent';
import { carryUnverified } from './runLoop/carryUnverified';
import { publishBoxes } from './runLoop/publishBoxes';
import { rebuildBoxes } from './runLoop/rebuildBoxes';
import { restoreComplete } from './runLoop/restoreComplete';
import { startRun } from './runLoop/startRun';
import { sweep } from './runLoop/sweep';
import { store } from './store';
import { verify } from './verify';

/**
 * Runs the loop component of an occurrence once per revision (MODEL 222-224): propagation restricted to the
 * component under the loop budget. Derived members start at held and sweep in order, each seeing what its
 * predecessors left, with the one staleness test, evaluation and store step of propagation; containers produced
 * inside the component (cross-array loops) are rebuilt before a member reads them. A full unchanged sweep completes
 * the run and stores every member that its last sweep found stale (keys change only at the end, 208). The 65th
 * charge of a member exhausts the run: the last complete sweep is restored, no reader is reached, and the
 * members' data addresses and declarations are recorded in `form.error`.
 * Journals the members' `solved` and `changedAt`, keys and stamps through `store` and `verify`, marks changed
 * members for the commit, queues their readers, and adds unverified live members to `pending`.
 * @param form - The mounted form.
 * @param occurrence - A derived field or gate taken off the queue that belongs to a loop (`loopOf` or `xmember` set).
 */
export function runLoop(form: Form, occurrence: number) {
  const { at: runKey, ids, boxes } = findComponent(form, occurrence);
  const rev = form.revision;
  if (form.loopRunAt[runKey] === rev) return;
  form.loopRunAt[runKey] = rev;
  const before = ids.map((id) => form.solved[id]);
  const boxBefore = boxes.map((id) => form.solved[id]);
  const isBox = new Set<number>(boxes);
  const dirty = new Set<number>(boxes);
  startRun(form, ids, boxes);
  let complete = ids.map((id) => form.solved[id]);
  const charges: LoopCharges = {
    tuples: new Array(ids.length).fill(undefined),
    counts: new Array(ids.length).fill(0),
    declarations: new Array(ids.length).fill(undefined),
  };
  const facts = new Array<unknown[] | undefined>(ids.length).fill(undefined);
  const stale = new Array<boolean>(ids.length).fill(false);
  const raws = new Array<unknown>(ids.length);
  let exhausted = false;
  for (;;) {
    const swept = sweep(
      form,
      ids,
      before,
      isBox,
      dirty,
      charges,
      facts,
      stale,
      raws,
    );
    if (swept === SWEEP_STATUS_EXHAUSTED) {
      exhausted = true;
      break;
    }
    complete = ids.map((id) => form.solved[id]);
    if (swept === SWEEP_STATUS_UNCHANGED) break;
    if (form.instrument) form.instrument.repeats++;
  }
  if (exhausted) restoreComplete(form, ids, complete, charges.declarations, isBox, dirty);
  else
    for (let idsIndex = 0; idsIndex < ids.length; idsIndex++)
      if (facts[idsIndex] !== undefined) {
        if (stale[idsIndex]) store(form, ids[idsIndex], facts[idsIndex]!, raws[idsIndex]);
        else verify(form, ids[idsIndex]);
      }
  carryUnverified(form, ids, rev);
  for (const id of boxes) dirty.add(id);
  rebuildBoxes(form, dirty);
  publishBoxes(form, boxes, boxBefore, rev);
  for (let idsIndex = 0; idsIndex < ids.length; idsIndex++) {
    const id = ids[idsIndex];
    if (isSameFact(before[idsIndex], form.solved[id])) continue;
    if (form.kind[id] !== GATE) markChanged(form, id);
    if (!exhausted) enqueueReaders(form, id);
  }
}
