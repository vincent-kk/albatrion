import { GATE, LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { decide } from '../decide';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Starts a loop run (MODEL 222): journals the `solved` and `changedAt` of every member and produced container, puts
 * each live derived field at its held value, and leaves the run's gates undecided and suppressed.
 * @param form - The mounted form; writes `solved` of the live leaves and, through `decide`, the gates' decisions.
 * @param ids - The component's members in sweep order.
 * @param boxes - The component's produced containers.
 */
export function startRun(form: Form, ids: number[], boxes: number[]) {
  for (const id of [...ids, ...boxes]) {
    journalWrite(form, form.solved, id, form.solved[id]);
    journalWrite(form, form.changedAt, id, form.changedAt[id]);
    if (form.kind[id] === LEAF && form.live[id])
      form.solved[id] = form.readAccepted[id](form, id, form.stored[form.slot[id]]);
  }
  for (const id of ids) if (form.kind[id] === GATE) decide(form, id, false);
}
