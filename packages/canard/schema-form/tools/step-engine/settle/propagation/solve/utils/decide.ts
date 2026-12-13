import { FLAG } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { markChanged } from '../../utils/cells/markChanged';
import { relive } from '../../utils/presence/relive';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Publishes the decision of a flag or gate in the solved state. A flag's change is published at commit; a gate's
 * change relives the fields it gates at once, since their layout follows the decision (MODEL Selection).
 * Journals `solved` and `changedAt` and stamps `changedAt` with the current revision.
 * @param form - The mounted form.
 * @param d - A flag or gate occurrence.
 * @param result - The decision just computed.
 * @returns Whether the decision changed.
 */
export function decide(form: Form, d: number, result: boolean): boolean {
  if (result === form.solved[d]) return false;
  journalWrite(form, form.solved, d, form.solved[d]);
  journalWrite(form, form.changedAt, d, form.changedAt[d]);
  form.solved[d] = result;
  form.changedAt[d] = form.revision;
  if (form.kind[d] === FLAG) markChanged(form, d);
  else {
    const T = form.tmpl[d];
    const m = form.inst[d];
    for (const field of T.gated[form.local[d]]) relive(form, m[field]);
  }
  return true;
}
