import { FLAG } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { markChanged } from '../../utils/cells/markChanged';
import { relive } from '../../utils/presence/relive';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Publishes the decision of a flag or gate in the solved state. A flag's change is published at commit; a gate's
 * change relives the fields it gates at once, since their layout follows the decision (MODEL Selection).
 * Journals `solved` and `changedAt` and stamps `changedAt` with the current revision.
 * @param form - The mounted form.
 * @param occurrence - A flag or gate occurrence.
 * @param result - The decision just computed.
 * @returns Whether the decision changed.
 */
export function decide(form: Form, occurrence: number, result: boolean): boolean {
  if (result === form.solved[occurrence]) return false;
  journalWrite(form, form.solved, occurrence, form.solved[occurrence]);
  journalWrite(form, form.changedAt, occurrence, form.changedAt[occurrence]);
  form.solved[occurrence] = result;
  form.changedAt[occurrence] = form.revision;
  if (form.kind[occurrence] === FLAG) markChanged(form, occurrence);
  else {
    const template = form.template[occurrence];
    const instanceMap = form.instanceMap[occurrence];
    for (const field of template.gated[form.local[occurrence]]) relive(form, instanceMap[field]);
  }
  return true;
}
