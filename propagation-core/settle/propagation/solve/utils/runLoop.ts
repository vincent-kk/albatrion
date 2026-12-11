import { GATE, LEAF } from '../../constants/occurrenceKinds';
import { THREW } from '../../constants/threw';
import type { Form } from '../../types/form';
import { readPath } from '../../utils/address/readPath';
import { markChanged } from '../../utils/cells/markChanged';
import { enqueue } from '../../utils/queue/enqueue';
import { enqueueReaders } from '../../utils/queue/enqueueReaders';
import { buildOutput } from '../../utils/readings/buildOutput';
import { readAccepted } from '../../utils/readings/readAccepted';
import { isSame } from '../../utils/values/isSame';
import { isShallowSame } from '../../utils/values/isShallowSame';
import { chargeTuple } from './chargeTuple';
import { decide } from './decide';
import { evaluate } from './evaluate';
import { findComponent } from './findComponent';
import { isStale } from './isStale';
import { readConsumed } from './readConsumed';
import { store } from './store';
import { verify } from './verify';

/**
 * Runs the loop component of an occurrence once per revision (MODEL 222-224): propagation restricted to the
 * component under the loop budget. Derived members start at held and sweep in order, each seeing what its
 * predecessors left, with the one staleness test, evaluation and store step of propagation; containers produced
 * inside the component (cross-array loops) are rebuilt before a member reads them. A full unchanged sweep completes
 * the run and stores every member that its last sweep found stale (keys change only at the end, 208). The 65th
 * charge of a member exhausts the run: the last complete sweep is restored, no reader is reached, and the
 * members' paths are appended to `form.error`.
 * Journals the members' `solved` and `changedAt`, keys and stamps through `store` and `verify`, marks changed
 * members for the commit, queues their readers, and adds unverified live members to `pending`.
 * @param form - The mounted form.
 * @param d - A derived field or gate taken off the queue that belongs to a loop (`loopOf` or `xmember` set).
 */
export function runLoop(form: Form, d: number) {
  const { at: runKey, ids, boxes } = findComponent(form, d);
  const rev = form.revision;
  if (form.loopRunAt[runKey] === rev) return;
  form.loopRunAt[runKey] = rev;
  const before = ids.map((id) => form.solved[id]);
  const boxBefore = boxes.map((id) => form.solved[id]);
  const isBox = new Set<number>(boxes);
  const dirty = new Set<number>(boxes);
  const rebuild = () => {
    const list = [...dirty].sort((p, q) => form.depth[q] - form.depth[p]);
    for (const id of list)
      form.solved[id] = form.live[id] ? buildOutput(form, id) : undefined;
    dirty.clear();
  };
  const dirtyUp = (id: number) => {
    for (
      let up = form.parent[id];
      up >= 0 && isBox.has(up) && !dirty.has(up);
      up = form.parent[up]
    )
      dirty.add(up);
  };
  for (const id of [...ids, ...boxes]) {
    form.journal.push(
      form.solved,
      id,
      form.solved[id],
      form.changedAt,
      id,
      form.changedAt[id],
    );
    if (form.kind[id] === LEAF && form.live[id])
      form.solved[id] = readAccepted(form, id, form.stored[form.slot[id]]);
  }
  // MODEL 222: a run starts with its gates undecided and suppressed.
  for (const id of ids) if (form.kind[id] === GATE) decide(form, id, false);
  let complete = ids.map((id) => form.solved[id]);
  const charged: (unknown[] | undefined)[] = new Array(ids.length).fill(
    undefined,
  );
  const counts = new Array<number>(ids.length).fill(0);
  const facts = new Array<unknown[] | undefined>(ids.length).fill(undefined);
  const stale = new Array<boolean>(ids.length).fill(false);
  const raws = new Array<unknown>(ids.length);
  let exhausted = false;
  for (;;) {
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
            rebuild();
            break;
          }
      }
      const c = readConsumed(form, id);
      if (!chargeTuple(charged, counts, i, c)) {
        exhausted = true;
        break;
      }
      facts[i] = c;
      stale[i] = isStale(form, id, c);
      if (gate) {
        // A kept decision is the one the run started from; a throw contributes nothing (MODEL 228).
        raws[i] = stale[i] ? evaluate(form, id, c) : before[i];
        if (decide(form, id, raws[i] === true)) changed = true;
        continue;
      }
      const held = form.stored[form.slot[id]];
      raws[i] = stale[i] ? evaluate(form, id, c) : held;
      const v = readAccepted(form, id, raws[i] === THREW ? held : raws[i]);
      if (!isSame(v, form.solved[id])) {
        form.solved[id] = v;
        dirtyUp(id);
        changed = true;
      }
    }
    if (exhausted) break;
    complete = ids.map((id) => form.solved[id]);
    if (!changed) break;
    if (form.instrument) form.instrument.repeats++;
  }
  if (exhausted) {
    // MODEL 224: restore the last complete sweep and name the members; a gate is named by its host (214).
    const paths = ids
      .filter((id) => form.kind[id] === GATE || form.live[id])
      .map((id) =>
        readPath(
          form,
          form.kind[id] === GATE
            ? form.inst[id][form.tmpl[id].owner[form.local[id]]]
            : id,
        ),
      );
    for (let i = 0; i < ids.length; i++) {
      if (form.kind[ids[i]] === GATE)
        decide(form, ids[i], complete[i] === true);
      else if (!isSame(form.solved[ids[i]], complete[i]))
        ((form.solved[ids[i]] = complete[i]), dirtyUp(ids[i]));
    }
    form.error = [...(form.error ?? []), ...paths];
  } else
    for (let i = 0; i < ids.length; i++)
      if (facts[i] !== undefined) {
        if (stale[i]) store(form, ids[i], facts[i]!, raws[i]);
        else verify(form, ids[i]);
      }
  // Members the run processes (gates, live derived fields) that it did not verify stay on the carried work list.
  for (const id of ids)
    if (
      (form.kind[id] === GATE || form.live[id]) &&
      form.verifiedAt[id] !== rev
    )
      form.pending.push(id);
  for (const id of boxes) dirty.add(id);
  rebuild();
  for (let i = 0; i < boxes.length; i++) {
    const id = boxes[i];
    const out = form.solved[id];
    const was = boxBefore[i];
    if (out === undefined ? was === undefined : isShallowSame(out, was)) {
      form.solved[id] = was;
      continue;
    }
    form.changedAt[id] = rev;
    if (form.instrument) form.instrument.producedChanges++;
    enqueueReaders(form, id);
    const up = form.parent[id];
    if (up >= 0 && form.tmpl[up].produced[form.local[up]]) enqueue(form, up);
  }
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (isSame(before[i], form.solved[id])) continue;
    if (form.kind[id] !== GATE) markChanged(form, id);
    if (!exhausted) enqueueReaders(form, id);
  }
}
