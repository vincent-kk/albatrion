import type { Form } from '../../../../structures/state/types/form';
import { enqueue } from '../../utils/queue/enqueue';
import { enqueueReaders } from '../../utils/queue/enqueueReaders';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Produces a container's output during Solve. A structural change journals `solved` and `changedAt`, then reaches
 * its readers and, when the parent is produced, queues the parent.
 * @param form - The mounted form.
 * @param id - An object or array occurrence taken off the queue.
 * @param rev - The current revision, stamped on `changedAt` when the output changed.
 */
export function produceOutput(form: Form, id: number, rev: number) {
  const out = form.live[id] ? buildOutput(form, id) : undefined;
  const cur = form.solved[id];
  if (out === undefined ? cur === undefined : isSameOutput(cur, out)) return;
  journalWrite(form, form.solved, id, cur);
  journalWrite(form, form.changedAt, id, form.changedAt[id]);
  form.solved[id] = out;
  form.changedAt[id] = rev;
  if (form.instrument) form.instrument.producedChanges++;
  enqueueReaders(form, id);
  const up = form.parent[id];
  if (up >= 0 && form.template[up].produced[form.local[up]]) enqueue(form, up);
}
