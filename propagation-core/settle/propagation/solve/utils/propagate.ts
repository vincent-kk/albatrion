import { ARRAY, CELL, FLAG, LEAF, OBJECT } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { setLeaf } from '../../utils/cells/setLeaf';
import { flushRebinds } from '../../utils/positions/flushRebinds';
import { enqueueReaders } from '../../utils/queue/enqueueReaders';
import { popLowestRank } from '../../utils/queue/popLowestRank';
import { readAccepted } from '../../utils/readings/readAccepted';
import { decide } from './decide';
import { evaluate } from './evaluate';
import { isStale } from './isStale';
import { produceOutput } from './produceOutput';
import { readConsumed } from './readConsumed';
import { readDecision } from './readDecision';
import { runLoop } from './runLoop';
import { settleCell } from './settleCell';
import { store } from './store';
import { verify } from './verify';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Solves by propagation: takes occurrences off the queue in rank order and rebuilds produced containers,
 * re-evaluates stale derived fields, flags and gates, and runs loops, queueing the readers of what changed. At the
 * end, a field that flipped in this Solve and is live is recorded in L, and one inactive forgets its key (MODEL 208).
 * First, the position cells whose membership changed are rebound (rule P1a); a cell is evaluated in its own branch.
 * Journals every persistent change; a result not verified in this revision is added to `pending`.
 * @param form - The mounted form with its queue filled; the queue is empty afterwards.
 */
export function propagate(form: Form) {
  const rev = form.revision;
  // Rule P1a, the flush point: every input phase and every reaction passes here before the heap is popped.
  flushRebinds(form);
  while (form.heap.length) {
    const d = popLowestRank(form.heap, form.rank);
    const kind = form.kind[d];
    if (kind === OBJECT || kind === ARRAY) {
      produceOutput(form, d, rev);
      continue;
    }
    if (kind === CELL) {
      settleCell(form, d, rev);
      continue;
    }
    if (kind === LEAF && !form.live[d]) continue;
    const T = form.tmpl[d];
    const l = form.local[d];
    if (T.xmember[l] !== null || T.loopOf[l] >= 0) {
      runLoop(form, d);
      continue;
    }
    const c = readConsumed(form, d);
    if (!isStale(form, d, c)) {
      verify(form, d);
      continue;
    }
    const raw = evaluate(form, d, c);
    store(form, d, c, raw);
    if (form.verifiedAt[d] !== rev) form.pending.push(d);
    if (kind === LEAF) {
      setLeaf(form, d, readAccepted(form, d, form.stored[form.slot[d]]));
      continue;
    }
    if (!decide(form, d, readDecision(form, d, raw)) || kind === FLAG) continue;
    // A member formula reads its group's active gate as a value (attachment makes it stale).
    if (T.readers[l].length) enqueueReaders(form, d);
  }
  // MODEL 208: keys change only at the end of a Solve.
  const flips = form.solveFlips;
  for (let i = 0; i < flips.length; i++) {
    const id = flips[i];
    if (form.live[id]) form.inLAt[id] = form.operation;
    else if (form.key[id] !== undefined) {
      journalWrite(form, form.key, id, form.key[id]);
      form.key[id] = undefined;
    }
  }
  flips.length = 0;
}
