import type { Form } from '../../../../structures/state/types/form';
import { journalWrite } from '../journal/journalWrite';
import { enqueue } from '../queue/enqueue';

/**
 * Force an attached flag or forget a detached presentation result.
 * @param form - The active Solve and operation journal.
 * @param id - The mounted flag.
 * @param attached - Whether its declaration currently applies to a live field.
 */
export function setFlagAttachment(form: Form, id: number, attached: boolean): void {
  if (attached) {
    form.forcedAt[id] = form.revision;
    enqueue(form, id);
  } else {
    journalWrite(form, form.key, id, form.key[id]);
    form.key[id] = undefined;
    journalWrite(form, form.solved, id, form.solved[id]);
    form.solved[id] = undefined;
  }
}
