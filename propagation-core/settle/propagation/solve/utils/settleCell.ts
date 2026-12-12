import type { Form } from '../../types/form';
import { enqueueReaders } from '../../utils/queue/enqueueReaders';
import { placeChild } from '../../utils/readings/placeChild';
import { isSameFact } from '../../utils/values/isSameFact';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Rule P1a, R1, R2, R5: the position cell's own branch of `propagate`. Its value is what the output places for its
 * target q (`placeChild`), ⊥ (undefined) when the chain did not resolve or its first array is not live; a value the
 * leaf sameness test finds different replaces the stored one and queues the cell's readers. A cell is not a field:
 * no change list, commit, notification, loop report, budget or load protection.
 * @param form - The form; journals `verifiedAt` and, on a change, `solved` and `changedAt`.
 * @param cell - A position cell taken off the queue.
 * @param rev - The current revision.
 */
export function settleCell(form: Form, cell: number, rev: number): void {
  const address = form.tmpl[cell].position[form.local[cell]]!;
  const q = form.chain[cell]?.[address.positions.length - 1] ?? -1;
  const value = q >= 0 && form.live[form.inst[cell][address.array]] ? placeChild(form, q) : undefined;
  if (form.instrument?.positions) form.instrument.positions.cellEvaluations++;
  journalWrite(form, form.verifiedAt, cell, form.verifiedAt[cell]);
  form.verifiedAt[cell] = rev;
  if (isSameFact(form.solved[cell], value)) return;
  journalWrite(form, form.solved, cell, form.solved[cell]);
  journalWrite(form, form.changedAt, cell, form.changedAt[cell]);
  form.solved[cell] = value;
  form.changedAt[cell] = rev;
  enqueueReaders(form, cell);
}
